const BaseModel = require('./BaseModel');

/**
 * PaymentModel
 * Manages persistence and transactional audit logging for `payments` and `payment_events`.
 */
class PaymentModel extends BaseModel {
  static async findById(paymentId) {
    const [rows] = await this.query('SELECT * FROM payments WHERE id = ?', [paymentId]);
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findByIdWithAppointment(paymentId) {
    const [rows] = await this.query(
      `SELECT p.*, a.owner_id, a.status AS appointment_status
       FROM payments p
       JOIN appointments a ON p.appointment_id = a.id
       WHERE p.id = ?`,
      [paymentId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findByIdWithDetails(paymentId) {
    const [rows] = await this.query(
      `SELECT p.*, a.appointment_reference, a.owner_id, a.start_time, s.name AS service_name, pet.name AS pet_name
       FROM payments p
       JOIN appointments a ON p.appointment_id = a.id
       JOIN services s ON a.service_id = s.id
       JOIN pets pet ON a.pet_id = pet.id
       WHERE p.id = ?`,
      [paymentId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findByAppointmentId(appointmentId) {
    const [rows] = await this.query(
      'SELECT * FROM payments WHERE appointment_id = ? ORDER BY created_at DESC',
      [appointmentId]
    );
    return rows;
  }

  static async findPaidByAppointment(appointmentId) {
    const [rows] = await this.query(
      "SELECT * FROM payments WHERE appointment_id = ? AND status = 'PAID'",
      [appointmentId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findPendingByAppointment(appointmentId) {
    const [rows] = await this.query(
      "SELECT * FROM payments WHERE appointment_id = ? AND status = 'PENDING'",
      [appointmentId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async createPending({ appointmentId, amount, currency, providerName, idempotencyKey }) {
    const [result] = await this.query(
      `INSERT INTO payments (appointment_id, amount, currency, status, provider_name, idempotency_key)
       VALUES (?, ?, ?, 'PENDING', ?, ?)`,
      [appointmentId, amount.toFixed(2), currency, providerName, idempotencyKey]
    );
    return result.insertId;
  }

  static async updateCheckoutSession(paymentId, sessionId, providerName) {
    await this.query(
      'UPDATE payments SET checkout_session_id = ?, provider_name = ? WHERE id = ?',
      [sessionId, providerName, paymentId]
    );
  }

  static async markPaidAndConfirmAppointment({
    paymentId,
    appointmentId,
    appointmentStatus,
    userId,
    transactionReference,
    paidAt,
    verificationPayload,
  }) {
    await this.transaction(async (tx) => {
      await tx.query(
        `UPDATE payments 
         SET status = 'PAID', transaction_reference = ?, paid_at = ?
         WHERE id = ?`,
        [transactionReference, paidAt, paymentId]
      );

      if (appointmentStatus === 'PENDING') {
        await tx.query(
          "UPDATE appointments SET status = 'CONFIRMED' WHERE id = ?",
          [appointmentId]
        );
        await tx.query(
          `INSERT INTO appointment_status_history (appointment_id, previous_status, new_status, changed_by_user_id, reason)
           VALUES (?, 'PENDING', 'CONFIRMED', ?, 'Confirmed automatically upon verified payment clearance')`,
          [appointmentId, userId]
        );
      }

      const eventId = `evt_verify_${paymentId}_${Date.now()}`;
      await tx.query(
        `INSERT INTO payment_events (payment_id, event_id, event_type, payload, status)
         VALUES (?, ?, 'payment.verified', ?, 'PROCESSED')`,
        [paymentId, eventId, JSON.stringify(verificationPayload)]
      );
    });
  }

  static async findEventByEventId(eventId) {
    const [rows] = await this.query(
      'SELECT id FROM payment_events WHERE event_id = ?',
      [eventId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findEventsByPaymentId(paymentId) {
    const [rows] = await this.query(
      'SELECT id, event_id, event_type, status, created_at FROM payment_events WHERE payment_id = ? ORDER BY created_at ASC',
      [paymentId]
    );
    return rows;
  }

  static async processWebhookPaymentCompleted({
    paymentId,
    eventId,
    eventType,
    transactionReference,
    rawEvent,
  }) {
    await this.transaction(async (tx) => {
      await tx.query(
        `UPDATE payments 
         SET status = 'PAID', transaction_reference = ?, paid_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [transactionReference, paymentId]
      );

      const [pRows] = await tx.query('SELECT appointment_id FROM payments WHERE id = ?', [paymentId]);
      if (pRows && pRows.length > 0) {
        await tx.query(
          "UPDATE appointments SET status = 'CONFIRMED' WHERE id = ? AND status = 'PENDING'",
          [pRows[0].appointment_id]
        );
      }

      await tx.query(
        `INSERT INTO payment_events (payment_id, event_id, event_type, payload, status)
         VALUES (?, ?, ?, ?, 'PROCESSED')`,
        [paymentId, eventId, eventType, JSON.stringify(rawEvent)]
      );
    });
  }

  static async findAllWithDetails() {
    const [payments] = await this.query(`
      SELECT p.*, a.appointment_reference, a.start_time,
             s.name AS service_name, pet.name AS pet_name,
             u_owner.full_name AS owner_name, u_owner.email AS owner_email
      FROM payments p
      JOIN appointments a ON p.appointment_id = a.id
      JOIN services s ON a.service_id = s.id
      JOIN pets pet ON a.pet_id = pet.id
      JOIN users u_owner ON a.owner_id = u_owner.id
      ORDER BY p.created_at DESC
    `);
    return payments;
  }

  static async getDashboardStats() {
    const [rows] = await this.query(`
      SELECT 
        COUNT(*) AS total_payments,
        SUM(CASE WHEN status = 'PAID' THEN amount ELSE 0 END) AS total_revenue,
        SUM(CASE WHEN status = 'PAID' THEN 1 ELSE 0 END) AS paid_count,
        SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending_count
      FROM payments
    `);
    return rows[0] || {};
  }

  static async getRecentForDashboard(limit = 6) {
    const [rows] = await this.query(
      `SELECT p.id, p.amount, p.currency, p.status, p.created_at, p.paid_at,
              a.appointment_reference, u.full_name AS owner_name
       FROM payments p
       JOIN appointments a ON p.appointment_id = a.id
       JOIN users u ON a.owner_id = u.id
       ORDER BY p.created_at DESC
       LIMIT ?`,
      [limit]
    );
    return rows;
  }
}

module.exports = PaymentModel;

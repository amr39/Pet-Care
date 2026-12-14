const BaseModel = require('./BaseModel');

const ALLOWED_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELLED', 'REJECTED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: [],
};

const BASE_SELECT = `
  SELECT a.*, 
         p.name AS pet_name, p.species AS pet_species, p.breed AS pet_breed,
         s.name AS service_name, s.duration_minutes,
         u_vet.full_name AS vet_name, v.specialty AS vet_specialty,
         u_owner.full_name AS owner_name, u_owner.email AS owner_email, u_owner.phone AS owner_phone,
         pay.id AS payment_id, pay.status AS payment_status, pay.amount AS payment_amount
  FROM appointments a
  JOIN pets p ON a.pet_id = p.id
  JOIN services s ON a.service_id = s.id
  JOIN veterinarians v ON a.vet_id = v.id
  JOIN users u_vet ON v.user_id = u_vet.id
  JOIN users u_owner ON a.owner_id = u_owner.id
  LEFT JOIN payments pay ON a.id = pay.appointment_id
`;

/**
 * AppointmentModel
 * Manages persistence, transactional booking locks, and status audit history
 * for `appointments` and `appointment_status_history`.
 */
class AppointmentModel extends BaseModel {
  static get ALLOWED_TRANSITIONS() {
    return ALLOWED_TRANSITIONS;
  }

  static async findAllForRole(user, filters = {}) {
    let sql;
    let params = [];

    if (user.role === 'OWNER') {
      sql = `${BASE_SELECT} WHERE a.owner_id = ? ORDER BY a.start_time DESC`;
      params = [user.id];
    } else if (user.role === 'VET') {
      if (!user.vetId) {
        return [];
      }
      sql = `${BASE_SELECT} WHERE a.vet_id = ? ORDER BY a.start_time ASC`;
      params = [user.vetId];
    } else {
      const conditions = ['1=1'];
      if (filters.status) {
        conditions.push('a.status = ?');
        params.push(filters.status.toUpperCase());
      }
      if (filters.vetId) {
        conditions.push('a.vet_id = ?');
        params.push(parseInt(filters.vetId, 10));
      }
      if (filters.date) {
        conditions.push('a.start_time >= ? AND a.start_time <= ?');
        params.push(`${filters.date} 00:00:00`, `${filters.date} 23:59:59`);
      }
      sql = `${BASE_SELECT} WHERE ${conditions.join(' AND ')} ORDER BY a.start_time DESC`;
    }

    const [appointments] = await this.query(sql, params);
    return appointments;
  }

  static async findByIdWithDetails(appointmentId) {
    const [rows] = await this.query(
      `SELECT a.*, 
              p.name AS pet_name, p.species AS pet_species, p.breed AS pet_breed, p.image_url AS pet_image,
              s.name AS service_name, s.description AS service_description, s.duration_minutes,
              u_vet.full_name AS vet_name, v.specialty AS vet_specialty, v.user_id AS vet_user_id,
              u_owner.full_name AS owner_name, u_owner.email AS owner_email, u_owner.phone AS owner_phone
       FROM appointments a
       JOIN pets p ON a.pet_id = p.id
       JOIN services s ON a.service_id = s.id
       JOIN veterinarians v ON a.vet_id = v.id
       JOIN users u_vet ON v.user_id = u_vet.id
       JOIN users u_owner ON a.owner_id = u_owner.id
       WHERE a.id = ?`,
      [appointmentId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findRawById(appointmentId) {
    const [rows] = await this.query('SELECT * FROM appointments WHERE id = ?', [appointmentId]);
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findByIdWithVetUser(appointmentId) {
    const [rows] = await this.query(
      `SELECT a.*, v.user_id AS vet_user_id 
       FROM appointments a
       JOIN veterinarians v ON a.vet_id = v.id
       WHERE a.id = ?`,
      [appointmentId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findWithServiceAndOwner(appointmentId) {
    const [rows] = await this.query(
      `SELECT a.*, s.name AS service_name, u.email AS owner_email
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       JOIN users u ON a.owner_id = u.id
       WHERE a.id = ?`,
      [appointmentId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findByPetIdSummary(petId, limit = 5) {
    const [rows] = await this.query(
      `SELECT a.id, a.appointment_reference, a.start_time, a.end_time, a.status, s.name AS service_name, u.full_name AS vet_name
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       JOIN veterinarians v ON a.vet_id = v.id
       JOIN users u ON v.user_id = u.id
       WHERE a.pet_id = ?
       ORDER BY a.start_time DESC
       LIMIT ?`,
      [petId, limit]
    );
    return rows;
  }

  static async findBookedForVetOnDate(vetId, startOfDay, endOfDay) {
    const [rows] = await this.query(
      `SELECT id, start_time, end_time, status 
       FROM appointments
       WHERE vet_id = ? 
         AND status IN ('PENDING', 'CONFIRMED')
         AND start_time >= ? AND start_time <= ?`,
      [vetId, startOfDay, endOfDay]
    );
    return rows;
  }

  static async getStatusHistory(appointmentId) {
    const [rows] = await this.query(
      `SELECT h.*, u.full_name AS changed_by_name
       FROM appointment_status_history h
       LEFT JOIN users u ON h.changed_by_user_id = u.id
       WHERE h.appointment_id = ?
       ORDER BY h.created_at ASC`,
      [appointmentId]
    );
    return rows;
  }

  static async createBookingWithLock({
    appointmentReference,
    ownerId,
    petId,
    vetId,
    serviceId,
    servicePrice,
    currency,
    startFormatted,
    endFormatted,
    notes,
  }) {
    return this.transaction(async (tx) => {
      const [overlapping] = await tx.query(
        `SELECT id FROM appointments
         WHERE vet_id = ?
           AND status IN ('PENDING', 'CONFIRMED')
           AND (start_time < ? AND end_time > ?)`,
        [vetId, endFormatted, startFormatted]
      );

      if (overlapping && overlapping.length > 0) {
        throw this.createError(
          'The requested appointment slot has just been reserved. Please select another slot.',
          409,
          'SLOT_ALREADY_BOOKED'
        );
      }

      const [insertResult] = await tx.query(
        `INSERT INTO appointments (
           appointment_reference, owner_id, pet_id, vet_id, service_id,
           service_price_snapshot, currency, start_time, end_time, status, notes
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
        [
          appointmentReference,
          ownerId,
          petId,
          vetId,
          serviceId,
          servicePrice,
          currency || 'USD',
          startFormatted,
          endFormatted,
          notes || null,
        ]
      );

      const apptId = insertResult.insertId;

      await tx.query(
        `INSERT INTO appointment_status_history (appointment_id, previous_status, new_status, changed_by_user_id, reason)
         VALUES (?, NULL, 'PENDING', ?, 'Appointment booked by owner')`,
        [apptId, ownerId]
      );

      return {
        id: apptId,
        appointmentReference,
        ownerId,
        petId,
        vetId,
        serviceId,
        servicePriceSnapshot: servicePrice,
        currency: currency || 'USD',
        startTime: startFormatted,
        endTime: endFormatted,
        status: 'PENDING',
      };
    });
  }

  static async cancelWithHistory(appointmentId, previousStatus, changedByUserId, reason) {
    return this.transaction(async (tx) => {
      await tx.query(
        "UPDATE appointments SET status = 'CANCELLED', cancellation_reason = ? WHERE id = ?",
        [reason, appointmentId]
      );

      await tx.query(
        `INSERT INTO appointment_status_history (appointment_id, previous_status, new_status, changed_by_user_id, reason)
         VALUES (?, ?, 'CANCELLED', ?, ?)`,
        [appointmentId, previousStatus, changedByUserId, reason]
      );
    });
  }

  static async updateStatusWithHistory(appointmentId, previousStatus, newStatus, changedByUserId, reason) {
    return this.transaction(async (tx) => {
      await tx.query(
        'UPDATE appointments SET status = ? WHERE id = ?',
        [newStatus, appointmentId]
      );

      await tx.query(
        `INSERT INTO appointment_status_history (appointment_id, previous_status, new_status, changed_by_user_id, reason)
         VALUES (?, ?, ?, ?, ?)`,
        [appointmentId, previousStatus, newStatus, changedByUserId, reason]
      );
    });
  }

  static async getDashboardStats() {
    const [rows] = await this.query(`
      SELECT 
        COUNT(*) AS total_appointments,
        SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending_appts,
        SUM(CASE WHEN status = 'CONFIRMED' THEN 1 ELSE 0 END) AS confirmed_appts,
        SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_appts,
        SUM(CASE WHEN status = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelled_appts,
        SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) AS rejected_appts
      FROM appointments
    `);
    return rows[0] || {};
  }

  static async getRecentForDashboard(limit = 6) {
    const [rows] = await this.query(
      `SELECT a.id, a.appointment_reference, a.start_time, a.status,
              p.name AS pet_name, s.name AS service_name,
              u_owner.full_name AS owner_name, u_vet.full_name AS vet_name
       FROM appointments a
       JOIN pets p ON a.pet_id = p.id
       JOIN services s ON a.service_id = s.id
       JOIN veterinarians v ON a.vet_id = v.id
       JOIN users u_vet ON v.user_id = u_vet.id
       JOIN users u_owner ON a.owner_id = u_owner.id
       ORDER BY a.created_at DESC
       LIMIT ?`,
      [limit]
    );
    return rows;
  }
}

module.exports = AppointmentModel;

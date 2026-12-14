const BaseModel = require('./BaseModel');

/**
 * VeterinarianModel
 * Manages persistence and entity queries for `veterinarians` and `vet_availability`.
 */
class VeterinarianModel extends BaseModel {
  static async findAll(showAll = false) {
    const sql = showAll
      ? `SELECT v.*, u.full_name, u.email, u.phone, u.is_active AS user_active
         FROM veterinarians v
         JOIN users u ON v.user_id = u.id
         ORDER BY v.created_at DESC`
      : `SELECT v.*, u.full_name, u.email, u.phone
         FROM veterinarians v
         JOIN users u ON v.user_id = u.id
         WHERE v.is_active = 1 AND u.is_active = 1
         ORDER BY u.full_name ASC`;

    const [vets] = await this.query(sql);
    return vets;
  }

  static async findById(vetId) {
    const [rows] = await this.query(
      `SELECT v.*, u.full_name, u.email, u.phone
       FROM veterinarians v
       JOIN users u ON v.user_id = u.id
       WHERE v.id = ?`,
      [vetId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findActiveById(vetId) {
    const [rows] = await this.query(
      'SELECT * FROM veterinarians WHERE id = ? AND is_active = 1',
      [vetId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findByUserId(userId) {
    const [rows] = await this.query(
      'SELECT id, specialty, license_number, bio, consultation_fee, is_active FROM veterinarians WHERE user_id = ?',
      [userId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findFirstActiveId() {
    const [rows] = await this.query(
      'SELECT id FROM veterinarians WHERE is_active = 1 LIMIT 1'
    );
    return rows && rows.length > 0 ? rows[0].id : 1;
  }

  static async createAccountWithDefaultSchedule({
    email,
    passwordHash,
    fullName,
    phone,
    address,
    specialty,
    licenseNumber,
    bio,
    consultationFee,
  }) {
    const normalizedEmail = email.toLowerCase().trim();
    const trimmedName = fullName.trim();
    const trimmedSpecialty = specialty.trim();

    return this.transaction(async (tx) => {
      const [userRes] = await tx.query(
        `INSERT INTO users (email, password_hash, full_name, role, phone, address, is_active)
         VALUES (?, ?, ?, 'VET', ?, ?, 1)`,
        [normalizedEmail, passwordHash, trimmedName, phone || null, address || null]
      );

      const userId = userRes.insertId;

      const [vetRes] = await tx.query(
        `INSERT INTO veterinarians (user_id, specialty, license_number, bio, consultation_fee, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`,
        [
          userId,
          trimmedSpecialty,
          licenseNumber ? licenseNumber.trim() : null,
          bio ? bio.trim() : null,
          consultationFee ? parseFloat(consultationFee).toFixed(2) : 60.00,
        ]
      );

      const vetId = vetRes.insertId;

      for (let day = 1; day <= 5; day++) {
        await tx.query(
          `INSERT INTO vet_availability (vet_id, day_of_week, start_time, end_time, slot_duration_minutes, is_active)
           VALUES (?, ?, '09:00:00', '17:00:00', 30, 1)`,
          [vetId, day]
        );
      }

      return {
        userId,
        vetId,
        email: normalizedEmail,
        fullName: trimmedName,
        role: 'VET',
        specialty: trimmedSpecialty,
      };
    });
  }

  static async getAvailabilityByDay(vetId, dayOfWeek) {
    const [schedules] = await this.query(
      `SELECT * FROM vet_availability 
       WHERE vet_id = ? AND day_of_week = ? AND is_active = 1`,
      [vetId, dayOfWeek]
    );
    return schedules;
  }

  static async replaceSchedule(vetId, scheduleEntries) {
    await this.query('DELETE FROM vet_availability WHERE vet_id = ?', [vetId]);

    for (const entry of scheduleEntries) {
      await this.query(
        `INSERT INTO vet_availability (vet_id, day_of_week, start_time, end_time, slot_duration_minutes, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          vetId,
          entry.dayOfWeek,
          entry.startTime || '09:00:00',
          entry.endTime || '17:00:00',
          entry.slotDurationMinutes || 30,
          entry.isActive !== undefined ? (entry.isActive ? 1 : 0) : 1,
        ]
      );
    }

    const [newSchedules] = await this.query(
      'SELECT * FROM vet_availability WHERE vet_id = ? ORDER BY day_of_week ASC',
      [vetId]
    );
    return newSchedules;
  }
}

module.exports = VeterinarianModel;

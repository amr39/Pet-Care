const BaseModel = require('./BaseModel');

/**
 * MedicalRecordModel
 * Manages persistence and entity queries for the `medical_records` table.
 */
class MedicalRecordModel extends BaseModel {
  static async findByPetId(petId) {
    const [records] = await this.query(
      `SELECT mr.*, 
              u.full_name AS vet_name, 
              v.specialty AS vet_specialty,
              a.appointment_reference
       FROM medical_records mr
       JOIN veterinarians v ON mr.vet_id = v.id
       JOIN users u ON v.user_id = u.id
       LEFT JOIN appointments a ON mr.appointment_id = a.id
       WHERE mr.pet_id = ?
       ORDER BY mr.examination_date DESC, mr.created_at DESC`,
      [petId]
    );
    return records;
  }

  static async findSimpleByPetId(petId) {
    const [records] = await this.query(
      `SELECT mr.*, u.full_name AS vet_name
       FROM medical_records mr
       JOIN veterinarians v ON mr.vet_id = v.id
       JOIN users u ON v.user_id = u.id
       WHERE mr.pet_id = ?
       ORDER BY mr.examination_date DESC`,
      [petId]
    );
    return records;
  }

  static async findByIdWithDetails(recordId) {
    const [rows] = await this.query(
      `SELECT mr.*, 
              p.name AS pet_name, 
              p.species AS pet_species, 
              p.owner_id, 
              u.full_name AS vet_name, 
              v.specialty AS vet_specialty
       FROM medical_records mr
       JOIN pets p ON mr.pet_id = p.id
       JOIN veterinarians v ON mr.vet_id = v.id
       JOIN users u ON v.user_id = u.id
       WHERE mr.id = ?`,
      [recordId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findByIdWithVetUser(recordId) {
    const [rows] = await this.query(
      `SELECT mr.*, v.user_id AS vet_user_id 
       FROM medical_records mr
       JOIN veterinarians v ON mr.vet_id = v.id
       WHERE mr.id = ?`,
      [recordId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async create({ petId, vetId, appointmentId, examinationDate, diagnosis, treatment, notes }) {
    const [result] = await this.query(
      `INSERT INTO medical_records (pet_id, vet_id, appointment_id, examination_date, diagnosis, treatment, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        petId,
        vetId,
        appointmentId || null,
        examinationDate,
        diagnosis.trim(),
        treatment.trim(),
        notes ? notes.trim() : null,
      ]
    );
    return result.insertId;
  }

  static async update(recordId, data) {
    const { updates, params } = this.buildUpdateClause({
      diagnosis: data.diagnosis !== undefined ? data.diagnosis.trim() : undefined,
      treatment: data.treatment !== undefined ? data.treatment.trim() : undefined,
      notes: data.notes !== undefined ? data.notes.trim() : undefined,
      examination_date: data.examinationDate,
    });

    if (updates.length > 0) {
      params.push(recordId);
      await this.query(`UPDATE medical_records SET ${updates.join(', ')} WHERE id = ?`, params);
    }
  }
}

module.exports = MedicalRecordModel;

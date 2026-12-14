const BaseModel = require('./BaseModel');

/**
 * VaccinationModel
 * Manages persistence and entity queries for the `vaccinations` table.
 */
class VaccinationModel extends BaseModel {
  static async findByPetId(petId) {
    const [rows] = await this.query(
      'SELECT * FROM vaccinations WHERE pet_id = ? ORDER BY administration_date DESC',
      [petId]
    );
    return rows;
  }

  static async findByPetIdWithRecords(petId) {
    const [rows] = await this.query(
      `SELECT v.*, mr.diagnosis, mr.treatment
       FROM vaccinations v
       LEFT JOIN medical_records mr ON v.medical_record_id = mr.id
       WHERE v.pet_id = ?
       ORDER BY v.administration_date DESC`,
      [petId]
    );
    return rows;
  }

  static async findByMedicalRecordId(medicalRecordId) {
    const [rows] = await this.query(
      'SELECT * FROM vaccinations WHERE medical_record_id = ?',
      [medicalRecordId]
    );
    return rows;
  }

  static async create({ petId, medicalRecordId, vaccineName, administrationDate, nextDueDate, batchNumber, notes }) {
    const [result] = await this.query(
      `INSERT INTO vaccinations (pet_id, medical_record_id, vaccine_name, administration_date, next_due_date, batch_number, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        petId,
        medicalRecordId || null,
        vaccineName.trim(),
        administrationDate,
        nextDueDate || null,
        batchNumber ? batchNumber.trim() : null,
        notes ? notes.trim() : null,
      ]
    );

    return {
      id: result.insertId,
      pet_id: petId,
      medical_record_id: medicalRecordId || null,
      vaccine_name: vaccineName.trim(),
      administration_date: administrationDate,
      next_due_date: nextDueDate || null,
      batch_number: batchNumber || null,
      notes: notes || null,
    };
  }
}

module.exports = VaccinationModel;

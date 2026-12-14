const BaseModel = require('./BaseModel');

const DEFAULT_PET_IMAGES = {
  dog: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=600&q=80',
  cat: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80',
  bird: 'https://images.unsplash.com/photo-1552728089-57bdde30beb3?auto=format&fit=crop&w=600&q=80',
  other: 'https://images.unsplash.com/photo-1425082661705-1834bfd09dca?auto=format&fit=crop&w=600&q=80',
};

/**
 * PetModel
 * Manages persistence and entity queries for the `pets` table.
 */
class PetModel extends BaseModel {
  static async findByOwner(ownerId) {
    const [pets] = await this.query(
      'SELECT * FROM pets WHERE owner_id = ? AND is_active = 1 ORDER BY created_at DESC',
      [ownerId]
    );
    return pets;
  }

  static async findAllWithOwners(filterOwnerId = null) {
    if (filterOwnerId) {
      const [pets] = await this.query(
        'SELECT p.*, u.full_name AS owner_name, u.email AS owner_email FROM pets p JOIN users u ON p.owner_id = u.id WHERE p.owner_id = ? ORDER BY p.created_at DESC',
        [filterOwnerId]
      );
      return pets;
    }

    const [pets] = await this.query(
      'SELECT p.*, u.full_name AS owner_name, u.email AS owner_email FROM pets p JOIN users u ON p.owner_id = u.id WHERE p.is_active = 1 ORDER BY p.created_at DESC'
    );
    return pets;
  }

  static async findById(petId) {
    const [rows] = await this.query('SELECT * FROM pets WHERE id = ?', [petId]);
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findByIdWithOwner(petId) {
    const [rows] = await this.query(
      `SELECT p.*, u.full_name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
       FROM pets p
       JOIN users u ON p.owner_id = u.id
       WHERE p.id = ?`,
      [petId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async create({ ownerId, name, species, breed, dateOfBirth, gender, weightKg, imageUrl }) {
    const finalImg = imageUrl || (DEFAULT_PET_IMAGES[species.toLowerCase()] || DEFAULT_PET_IMAGES.other);
    const parsedWeight = weightKg ? parseFloat(weightKg) : null;

    const [result] = await this.query(
      `INSERT INTO pets (owner_id, name, species, breed, date_of_birth, gender, weight_kg, image_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        ownerId,
        name.trim(),
        species.trim(),
        breed ? breed.trim() : null,
        dateOfBirth || null,
        gender || 'UNKNOWN',
        parsedWeight,
        finalImg,
      ]
    );

    return {
      id: result.insertId,
      owner_id: ownerId,
      name: name.trim(),
      species: species.trim(),
      breed: breed || null,
      date_of_birth: dateOfBirth || null,
      gender: gender || 'UNKNOWN',
      weight_kg: parsedWeight,
      image_url: finalImg,
      is_active: 1,
    };
  }

  static async update(petId, petData) {
    const { updates, params } = this.buildUpdateClause({
      name: petData.name,
      species: petData.species,
      breed: petData.breed,
      date_of_birth: petData.dateOfBirth,
      gender: petData.gender,
      weight_kg: petData.weightKg,
      image_url: petData.imageUrl,
      is_active: petData.isActive,
    });

    if (updates.length > 0) {
      params.push(petId);
      await this.query(`UPDATE pets SET ${updates.join(', ')} WHERE id = ?`, params);
    }
  }

  static async hasHistoricalRecords(petId) {
    const [appts] = await this.query('SELECT COUNT(*) AS c FROM appointments WHERE pet_id = ?', [petId]);
    const [meds] = await this.query('SELECT COUNT(*) AS c FROM medical_records WHERE pet_id = ?', [petId]);
    const [vacs] = await this.query('SELECT COUNT(*) AS c FROM vaccinations WHERE pet_id = ?', [petId]);

    const apptCount = (appts[0] && appts[0].c) || 0;
    const medCount = (meds[0] && meds[0].c) || 0;
    const vacCount = (vacs[0] && vacs[0].c) || 0;

    return apptCount > 0 || medCount > 0 || vacCount > 0;
  }

  static async deactivate(petId) {
    await this.query('UPDATE pets SET is_active = 0 WHERE id = ?', [petId]);
  }

  static async hardDelete(petId) {
    await this.query('DELETE FROM pets WHERE id = ?', [petId]);
  }

  static async countActive() {
    const [rows] = await this.query('SELECT COUNT(*) AS total_pets FROM pets WHERE is_active = 1');
    return (rows[0] && rows[0].total_pets) || 0;
  }
}

module.exports = PetModel;

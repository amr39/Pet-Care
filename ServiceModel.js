const BaseModel = require('./BaseModel');

/**
 * ServiceModel
 * Manages persistence and entity queries for the `services` table.
 */
class ServiceModel extends BaseModel {
  static async findAll(showAll = false) {
    const sql = showAll
      ? 'SELECT * FROM services ORDER BY created_at DESC'
      : 'SELECT * FROM services WHERE is_active = 1 ORDER BY name ASC';
    const [services] = await this.query(sql);
    return services;
  }

  static async findById(serviceId) {
    const [rows] = await this.query('SELECT * FROM services WHERE id = ?', [serviceId]);
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async create({ name, description, price, durationMinutes, currency, isActive }) {
    const numericPrice = parseFloat(price);
    const [result] = await this.query(
      `INSERT INTO services (name, description, price, currency, duration_minutes, is_active)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        description ? description.trim() : null,
        numericPrice.toFixed(2),
        currency || 'USD',
        durationMinutes ? parseInt(durationMinutes, 10) : 30,
        isActive !== undefined ? (isActive ? 1 : 0) : 1,
      ]
    );

    return this.findById(result.insertId);
  }

  static async update(serviceId, data) {
    const { updates, params } = this.buildUpdateClause({
      name: data.name !== undefined ? data.name.trim() : undefined,
      description: data.description !== undefined ? (data.description ? data.description.trim() : null) : undefined,
      price: data.price !== undefined ? parseFloat(data.price).toFixed(2) : undefined,
      duration_minutes: data.durationMinutes !== undefined ? parseInt(data.durationMinutes, 10) : undefined,
      currency: data.currency !== undefined ? data.currency.toUpperCase() : undefined,
      is_active: data.isActive !== undefined ? (data.isActive ? 1 : 0) : undefined,
    });

    if (updates.length > 0) {
      params.push(serviceId);
      await this.query(`UPDATE services SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    return this.findById(serviceId);
  }
}

module.exports = ServiceModel;

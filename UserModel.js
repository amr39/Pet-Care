const BaseModel = require('./BaseModel');

/**
 * UserModel
 * Manages persistence and entity queries for the `users` table.
 */
class UserModel extends BaseModel {
  static async findActiveAuthById(userId) {
    const [rows] = await this.query(
      'SELECT id, email, full_name, role, is_active FROM users WHERE id = ?',
      [userId]
    );
    if (!rows || rows.length === 0 || !rows[0].is_active) {
      return null;
    }
    return rows[0];
  }

  static async findById(userId) {
    const [rows] = await this.query(
      'SELECT id, email, full_name, role, phone, address, is_active, created_at FROM users WHERE id = ?',
      [userId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async findByEmail(email) {
    const [rows] = await this.query(
      'SELECT id, email, password_hash, full_name, role, phone, address, is_active FROM users WHERE email = ?',
      [email.toLowerCase().trim()]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async existsByEmail(email) {
    const [rows] = await this.query(
      'SELECT id FROM users WHERE email = ?',
      [email.toLowerCase().trim()]
    );
    return Boolean(rows && rows.length > 0);
  }

  static async create({ email, passwordHash, fullName, role = 'OWNER', phone = null, address = null }) {
    const normalizedEmail = email.toLowerCase().trim();
    const trimmedName = fullName.trim();

    const [result] = await this.query(
      `INSERT INTO users (email, password_hash, full_name, role, phone, address, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [normalizedEmail, passwordHash, trimmedName, role, phone || null, address || null]
    );

    return {
      id: result.insertId,
      email: normalizedEmail,
      full_name: trimmedName,
      role,
      phone: phone || null,
      address: address || null,
    };
  }

  static async updateProfile(userId, { fullName, phone, address }) {
    const { updates, params } = this.buildUpdateClause({
      full_name: fullName !== undefined ? fullName.trim() : undefined,
      phone,
      address,
    });

    if (updates.length > 0) {
      params.push(userId);
      await this.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    return this.findById(userId);
  }

  static async findAll({ role, isActive } = {}) {
    const conditions = ['1=1'];
    const params = [];

    if (role) {
      conditions.push('role = ?');
      params.push(role.toUpperCase());
    }
    if (isActive !== undefined && isActive !== null) {
      conditions.push('is_active = ?');
      params.push(isActive ? 1 : 0);
    }

    const [users] = await this.query(
      `SELECT id, email, full_name, role, phone, address, is_active, created_at
       FROM users
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC`,
      params
    );
    return users;
  }

  static async updateStatus(userId, isActive) {
    await this.query('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, userId]);
    const [rows] = await this.query(
      'SELECT id, email, full_name, role, is_active FROM users WHERE id = ?',
      [userId]
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  static async getDashboardCounts() {
    const [rows] = await this.query(`
      SELECT 
        COUNT(*) AS total_users,
        SUM(CASE WHEN role = 'OWNER' THEN 1 ELSE 0 END) AS total_owners,
        SUM(CASE WHEN role = 'VET' THEN 1 ELSE 0 END) AS total_vets,
        SUM(CASE WHEN role = 'ADMIN' THEN 1 ELSE 0 END) AS total_admins
      FROM users
    `);
    return rows[0] || {};
  }
}

module.exports = UserModel;

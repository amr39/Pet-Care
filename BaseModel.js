const db = require('../config/db');

/**
 * BaseModel
 * Shared data-access utilities, error factory, and parameterized update builder
 * for all domain models in the PetCare MVC architecture.
 */
class BaseModel {
  static async query(sql, params = []) {
    return db.query(sql, params);
  }

  static async transaction(callback) {
    return db.transaction(callback);
  }

  static createError(message, status = 500, code = 'INTERNAL_SERVER_ERROR', details = undefined) {
    const error = new Error(message);
    error.status = status;
    error.code = code;
    if (details !== undefined) {
      error.details = details;
    }
    return error;
  }

  /**
   * Builds a parameterized SET clause from a column-to-value mapping,
   * omitting any entries whose value is strictly undefined.
   */
  static buildUpdateClause(columnMap) {
    const updates = [];
    const params = [];

    for (const [column, value] of Object.entries(columnMap)) {
      if (value !== undefined) {
        updates.push(`${column} = ?`);
        params.push(value);
      }
    }

    return { updates, params };
  }
}

module.exports = BaseModel;

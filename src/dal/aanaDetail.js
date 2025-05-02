const pool = require('../utils/database');

class AAnaDetailDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "aana_details" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByFilter(params) {
    const { filter={}, cols=['*'] } = params;
    const keys = Object.keys(filter);
    if (keys.length === 0) return null;
  
    const conditions = keys.map((key, idx) => `"${key}" = $${idx + 1}`).join(' AND ');
    const values = Object.values(filter);
  
    const query = `SELECT ${cols} FROM "aana_details" WHERE ${conditions}`;
    const result = await pool.query(query, values);
  
    if (result.rows.length === 0) return null;
    return result.rows;
  }
}

module.exports = { AAnaDetailDal };
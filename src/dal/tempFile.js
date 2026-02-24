const pool = require('../utils/database');

class TempFileDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "temp_files" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByFilter(params) {
    const { filter={}, cols=['*'], singleRecord=false } = params;
    const keys = Object.keys(filter);
    if (keys.length === 0) return null;
  
    const conditions = keys.map((key, idx) => `"${key}" = $${idx + 1}`).join(' AND ');
    const values = Object.values(filter);
  
    const query = `SELECT ${cols} FROM "temp_files" WHERE ${conditions} ORDER BY id DESC`;
    const { rows } = await pool.query(query, values);
    return singleRecord & rows.length ? rows.pop() : rows;
  }

  static async deleteByFilter(params) {
    const { filter = {} } = params;
    const keys = Object.keys(filter);
    if (keys.length === 0) return 0; // Return 0 deletions if no filter
  
    const conditions = keys.map((key, idx) => `"${key}" = $${idx + 1}`).join(' AND ');
    const values = Object.values(filter);
  
    const query = `DELETE FROM "temp_files" WHERE ${conditions}`;
    const result = await pool.query(query, values);
    return result.rowCount; // number of rows deleted
  }

  static async updateByFilter(params) {
    const { filter = {}, updateData = {} } = params;
    
    const filterKeys = Object.keys(filter);
    const updateKeys = Object.keys(updateData);
  
    if (filterKeys.length === 0 || updateKeys.length === 0) {
      // No filter or no update data? Return 0 rows updated
      return 0;
    }
  
    // Preparing SET clause
    const setClauses = updateKeys.map((key, idx) => `"${key}" = $${idx + 1}`);
    const setValues = Object.values(updateData);
  
    // Prepare WHERE clause
    const whereClauses = filterKeys.map((key, idx) => `"${key}" = $${idx + 1 + updateKeys.length}`);
    const whereValues = Object.values(filter);
  
    const query = `
      UPDATE "temp_files"
      SET ${setClauses.join(', ')}
      WHERE ${whereClauses.join(' AND ')}
    `;
  
    const result = await pool.query(query, [...setValues, ...whereValues]);
    return result.rowCount; // number of rows updated
  }  
  
}

module.exports = { TempFileDal };
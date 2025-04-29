const pool = require('../utils/database');

class UserOfferCodeDal {

  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_offer_code" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByFilter(filter = {}) {
    const keys = Object.keys(filter);
    if (keys.length === 0) return null;
  
    const conditions = keys.map((key, idx) => `"${key}" = $${idx + 1}`).join(' AND ');
    const values = Object.values(filter);
  
    const query = `SELECT * FROM "user_offer_code" WHERE ${conditions}`;
    const result = await pool.query(query, values);
  
    if (result.rows.length === 0) return null;
    return result.rows;
  }

  static async getWithOfferCodeByUserId(userId) {
    const query = `
      SELECT 
        uoc.*, 
        oc.id AS offer_code_id,
        oc.code AS offer_code,
        oc.discount,
        oc.subscription_id
      FROM "user_offer_code" uoc
      JOIN "offer_code" oc ON uoc.offer_code_id = oc.id
      WHERE uoc.user_id = $1
    `;
    const result = await pool.query(query, [userId]);
    return result.rows;
  }
  
}

module.exports = { UserOfferCodeDal };
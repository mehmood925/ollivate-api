const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');

class CrnaUserResponseDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "crna_user_response" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async findUserResponse(params) {
    const { userId, consecutiveDays } = params;

    const query = `SELECT TO_CHAR(DATE(created_at), 'YYYY-MM-DD') as created_at FROM crna_user_response WHERE user_id = ${userId} AND (${consecutiveDays.map(day => `created_at >= '${day}'`).join(' OR ')}) GROUP BY DATE(created_at) ORDER BY created_at;`;
    console.log(query);
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows;
  }
}

module.exports = { CrnaUserResponseDal };

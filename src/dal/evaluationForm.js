const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const pool = require('../utils/database');

class EvaulationFormDal {
  static async create(params) {
    await this.deleteIfExists(params.tag_id);
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_evaluation_form" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async deleteIfExists(tag_id) {
    const query = `DELETE FROM "user_evaluation_form" WHERE "tag_id" = $1`;
    const response = await pool.query(query, [tag_id]);
    return response.rows[0];
  }
}

module.exports = { EvaulationFormDal };

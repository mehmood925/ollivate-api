const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');

class RedeemCodeDal {

  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "redeem_code" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "redeem_code" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "redeem_code" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async getValidRedeemCode(params) {
    const { code, subscription } = params;
    const query = `SELECT id, discount, url, code FROM "redeem_code" WHERE code = $1 AND subscription_id = $2 AND $3 >= valid_from AND $3 <= valid_until`;
    const result = await pool.query(query, [code, subscription, new Date()]);
    return result.rows[0];
  }
}

module.exports = { RedeemCodeDal };
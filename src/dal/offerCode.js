const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');

class OfferCodeDal {

  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "offer_code" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "offer_code" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "offer_code" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async validateOfferCode(params) {
    const { code, subscription, platform } = params;
    const query = `
      SELECT id, discount, url, code 
      FROM "offer_code" 
      WHERE code = $1 
        AND subscription_id = $2 
        AND $3 >= ${platform}_valid_from 
        AND (${platform}_valid_until IS NULL OR $3 <= ${platform}_valid_until) 
        AND ${platform}_only=$4`;
    const result = await pool.query(query, [code, subscription, new Date(), true]);
    return result.rows[0];
  }
}

module.exports = { OfferCodeDal };
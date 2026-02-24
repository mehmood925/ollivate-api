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

  static async getByFilter(filter = {}) {
    const keys = Object.keys(filter);
    if (keys.length === 0) return null;
  
    const conditions = keys.map((key, idx) => `"${key}" = $${idx + 1}`).join(' AND ');
    const values = Object.values(filter);
  
    const query = `SELECT * FROM "offer_code" WHERE ${conditions}`;
    const result = await pool.query(query, values);
  
    if (result.rows.length === 0) return null;
    return result.rows;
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
      SELECT id, discount, url, code, subscription_id
      FROM "offer_code" 
      WHERE code = $1 
        AND (${platform}_valid_from IS NULL OR $2 >= ${platform}_valid_from) 
        AND (${platform}_valid_until IS NULL OR $2 <= ${platform}_valid_until) 
        AND ${platform}_only=$3
        AND subscription_id=$4
        `;
    const result = await pool.query(query, [code, new Date(), true, subscription]);
    return result.rows[0];
  }

static async offerCodeReachedLimit(params) {
    const { code, platform } = params;
    const query = `
      SELECT id, discount, url, code 
      FROM "offer_code" 
      WHERE code = $1 
        AND ${platform}_only=$2
        AND ${platform}_max_redemptions <= ${platform}_redemptions_count
      `;
    const result = await pool.query(query, [code, true]);
    return result.rows[0];
  }
  
static async incrementRedemptionCount(params) {
    const { code, platform} = params;

    const query = `
      UPDATE "offer_code"
      SET "${platform}_redemptions_count" = COALESCE("${platform}_redemptions_count", 0) + 1
      WHERE code = $1 
        AND ${platform}_only=$2
      RETURNING *;
    `;
    const result = await pool.query(query, [code, true]);
    if (!result.rows.length) return null;
    return result.rows.pop();
  }  
}

module.exports = { OfferCodeDal };
const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');

class SchoolDal {
    static async isSchoolNameUnique(schoolName) {
        const query = `SELECT * FROM "school" WHERE LOWER("name") = LOWER($1)`;
        const result = await pool.query(query, [schoolName]);
        return result.rows.length === 0; // No rows found, means the name is unique
    }
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "school" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "school" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async updateById(id, array) {
    let columns = '';
    array.forEach((element) => {
      if (typeof element.value !== 'string')
        columns += `"${element.column}" = ${element.value},`;
      else columns += `"${element.column}" = '${element.value}',`;
    });
    columns += `"updated_at" = '${DateTime.now().toFormat(
      'yyyy-MM-dd HH:mm:ss.SSS',
    )}'`;
    const query = `UPDATE "school" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async deleteById(id) {
    const result = await pool.query(
      'DELETE FROM "school" WHERE id = $1 RETURNING *',
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "school" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async getByUserIdAndTagId(params) {
    const query = `SELECT id, content AS note FROM "school" WHERE user_id = $1 AND tag_id = $2`;
    const result = await pool.query(query, [params.user_id, params.tag_id]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByFilter(filter, pagination=null) {
    const qParams = [];
    let whereClause = '1=1';
    Object.entries(filter).forEach(([key, val], indx) => {
      whereClause += ` AND ${key} = $${indx + 1}`;
      qParams.push(val);
    });

    let query = `SELECT * FROM "school" WHERE ${whereClause} ORDER BY created_at DESC`;
    if(pagination) query += ` OFFSET ${pagination.skip} LIMIT ${pagination.limit}`
    const result = await pool.query(query, qParams);
    console.log("query", query)
    return result.rows;
  }

  static async countAllUserNotesByIndex(index, value) {
    const query = `SELECT COUNT(*) FROM "school" WHERE ${index}=$1`;
    const result = await pool.query(query, [value]);

    return result.rows[0].count;
  }

}

module.exports = { SchoolDal };

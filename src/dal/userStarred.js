const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');

class UserStarredDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_starred" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "user_starred" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "user_starred" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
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
    const query = `UPDATE "user_starred" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async deleteById(id) {
    const result = await pool.query(
      'DELETE FROM "user_starred" WHERE id = $1 RETURNING *',
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "user_starred" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByFilter(filter) {
    const qParams = [];
    let whereClause = '1=1';
    Object.entries(filter).forEach(([key, val], indx) => {
      whereClause += ` AND ${key} = $${indx + 1}`
      qParams.push(val);
    })
    
    const result = await pool.query(
      `DELETE FROM "user_starred" WHERE ${whereClause} RETURNING *`,
      qParams,
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async getByUserIdAndTagId(params) {
    const query = `SELECT * FROM "user_starred" WHERE user_id = $1 AND tag_id = $2`;
    const result = await pool.query(query, [params.user_id, params.tag_id]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value, pagination, search) {
    let whereClause = `${index}=$1`
    const qParams = [value];

    if(search)whereClause += ` AND t.title ILIKE '%${search}%'`
    
    const query = `
      SELECT 
        us.id,
        u.first_name, 
        u.last_name , 
        u.display_name,
        u.email, 
        t.title AS tag_title,
        us.created_at, 
        us.updated_at,
        qo.option AS answer
      FROM "user_starred" AS us
        INNER join "user" AS u
          ON us.user_id = u.id
        INNER JOIN "tag" AS t
          ON us.tag_id = t.id
        LEFT JOIN "question_option" as qo
          ON us.tag_id = qo.question_id
          AND qo.option_status = 'correct'
      WHERE ${whereClause}
      ORDER BY created_at DESC
      OFFSET ${pagination.skip} LIMIT ${pagination.limit}
    `;
    const result = await pool.query(query, qParams);
    if (result.rows.length === 0) return [];
    return result.rows;
  }
}

module.exports = { UserStarredDal };

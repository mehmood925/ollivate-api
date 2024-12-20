const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');

class UserNotesDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_notes" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "user_notes" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value, pagination, search) {
    let whereClause = `${index}=$1`
    const qParams = [value];

    if(search)whereClause += ` AND t.title ILIKE '%${search}%'`
    
    const query = `
      SELECT 
        un.id,
        u.first_name, 
        u.last_name , 
        u.display_name,
        u.email, 
        t.title AS tag_title,
        un.content AS content,
        un.created_at, 
        un.updated_at
      FROM "user_notes" AS un
        INNER join "user" AS u
          on un.user_id = u.id
        inner join "tag" AS t
          on un.tag_id = t.id
      WHERE ${whereClause}
      ORDER BY created_at DESC
      OFFSET ${pagination.skip} LIMIT ${pagination.limit}
    `;
    const result = await pool.query(query, qParams);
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
    const query = `UPDATE "user_notes" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async deleteById(id) {
    const result = await pool.query(
      'DELETE FROM "user_notes" WHERE id = $1 RETURNING *',
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "user_notes" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async getByUserIdAndTagId(params) {
    const query = `SELECT id, content AS note FROM "user_notes" WHERE user_id = $1 AND tag_id = $2`;
    const result = await pool.query(query, [params.user_id, params.tag_id]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByFilter(filter) {
    const qParams = [];
    let whereClause = '1=1';
    Object.entries(filter).forEach(([key, val], indx) => {
      whereClause += ` AND ${key} = $${indx + 1}`;
      qParams.push(val);
    });

    const query = `SELECT * FROM "user_notes" WHERE ${whereClause}`;
    const result = await pool.query(query, qParams);
  
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

}

module.exports = { UserNotesDal };

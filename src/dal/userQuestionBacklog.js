const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { getTableName } = require('../utils/common');

class UserQuestionBacklogDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_questions_backlog" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "user_questions_backlog" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "user_questions_backlog" WHERE "${index}" = $1`;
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
    const query = `UPDATE "user_questions_backlog" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async deleteById(id) {
    const result = await pool.query(
      'DELETE FROM "user_questions_backlog" WHERE id = $1 RETURNING *',
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "user_questions_backlog" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async findByQuestionIdAndUserId(questionId, userId, role) {
    const table = getTableName("user_questions_backlog",role);
    const query = `
      SELECT *
      FROM ${table}
      WHERE question_id = $1 AND user_id = $2
      LIMIT 1;
    `;
    const result = await pool.query(query, [questionId, userId]);
    if (result.rows.length === 0) {
      return null;
    }
    return result.rows[0];
  }

  static async fetchUserQuestions(params) {
    const { userId, currentTime, limit } = params;
    const query = `SELECT 
        uqb.* , 
        (
            (3 * uqb."wrong_count") + 
            (2 * FLOOR(($2 - uqb."next_schedule_time_epoc") / 86400000)) + 
            (1 * FLOOR(($2 - uqb."last_time_asked_epoc") / 86400000)) - 
            (0.5 * uqb."view_count")
        ) AS score
      FROM 
        "user_questions_backlog" uqb
      WHERE 
        uqb."user_id" = $1 
        AND uqb."next_schedule_time_epoc" < $2
      ORDER BY 
        score DESC
      LIMIT $3;`;
    const result = await pool.query(query, [userId, currentTime, limit]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async fetchUserQuestionsWithoutTimeFilter(params) {
    const { userId, limit } = params;
    const query = `SELECT 
        uqb.* , 
        (
            (3 * uqb."wrong_count") + 
            (0.5 * uqb."view_count")
        ) AS score
      FROM 
        "user_questions_backlog" uqb
      WHERE 
        uqb."user_id" = $1 
      ORDER BY 
        score DESC
      LIMIT $2;`;
    const result = await pool.query(query, [userId, limit]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }
}

module.exports = { UserQuestionBacklogDal };

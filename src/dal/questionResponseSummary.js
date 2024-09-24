const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');

class QuestionResponseSummaryDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "question_response_summary" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "question_response_summary" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "question_response_summary" WHERE "${index}" = $1`;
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
    const query = `UPDATE "question_response_summary" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async deleteById(id) {
    const result = await pool.query(
      'DELETE FROM "question_response_summary" WHERE id = $1 RETURNING *',
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "question_response_summary" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async updateStats(
    questionId,
    questionType,
    wrongCount,
    rightCount,
    totalAttempts,
    reportCount,
    totalTimeSpent,
    hintCount,
  ) {
    // const query = `UPDATE question_response_summary
    // SET
    //   incorrect_attempts = incorrect_attempts + $3,
    //   correct_attempts = correct_attempts + $4,
    //   total_attempts = total_attempts + $5,
    //   report_count = report_count + $6,
    //   time_spent = time_spent + $7,
    //   hint_count = hint_count + $8
    // WHERE question_id = $1
    //   AND question_type = $2
    // `;
    // const result = await pool.query(query, [
    //   questionId,
    //   questionType,
    //   wrongCount,
    //   rightCount,
    //   totalAttempts,
    //   reportCount,
    //   totalTimeSpent,
    //   hintCount,
    // ]);
    // return result.rows[0];
  }
}

module.exports = { QuestionResponseSummaryDal };

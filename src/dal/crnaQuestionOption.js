const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');

class CrnaQuestionOptionDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "crna_question_option" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "crna_question_option" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async updateOptionSelectionCounter(
    questionId,
    questionType,
    optionId,
  ) {
    const query = `UPDATE "crna_question_option"
      SET option_selected_count = COALESCE(option_selected_count, 0) + 1
      WHERE question_id = $1
        AND question_type = $2
        AND id = $3;
    `;
    const result = await pool.query(query, [
      questionId,
      questionType,
      optionId,
    ]);
    return result.rows[0];
  }
}

module.exports = { CrnaQuestionOptionDal };

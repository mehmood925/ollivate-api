const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');

class QuestionOptionDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "question_option" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "question_option" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "question_option" WHERE "${index}" = $1`;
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
    const query = `UPDATE "question_option" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async deleteById(id) {
    const result = await pool.query(
      'DELETE FROM "question_option" WHERE id = $1 RETURNING *',
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "question_option" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async getOptions(id) {
    const answersQuery = `
    SELECT 
        qo.id AS option_id,
        qo.option AS option_title,
        qo.question_type AS option_question_type
    FROM 
        question_option qo
    WHERE 
        qo.question_id = $1;
    `;
    const result = await pool.query(answersQuery, [id]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getCorrectOptions(id) {
    const answersQuery = `
    SELECT 
        qo.id AS answer_id,
        qo.id AS answer_option_id,
        qo.question_type AS answer_question_type
    FROM 
        question_option qo
    WHERE 
        qo.question_id = $1 and qo.option_status = '${CONSTANTS.CORRECT}';
    `;
    const result = await pool.query(answersQuery, [id]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async updateOptionSelectionCounter(
    questionId,
    questionType,
    optionId,
  ) {
    const query = `UPDATE question_option
    SET option_selected_count = option_selected_count + 1
    WHERE question_id = $1
      AND question_type = $2
      AND id = $3;`;
    const result = await pool.query(query, [
      questionId,
      questionType,
      optionId,
    ]);
    return result.rows[0];
  }
}

module.exports = { QuestionOptionDal };

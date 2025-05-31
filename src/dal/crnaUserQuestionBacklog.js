const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');

class CrnaUserQuestionBacklogDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "crna_user_questions_backlog" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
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
      const query = `UPDATE ${CONSTANTS.CRNA_USER_QUESTION_BACKLOG} SET ${columns} WHERE id = ${id}`;
      const result = await pool.query(query);
      return result;
    }
}

module.exports = { CrnaUserQuestionBacklogDal };

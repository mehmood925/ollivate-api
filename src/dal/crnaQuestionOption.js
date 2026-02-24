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

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "crna_question_option" WHERE "${index}" = $1`;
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
    const query = `UPDATE "crna_question_option" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async deleteById(id) {
    const result = await pool.query(
      'DELETE FROM "crna_question_option" WHERE id = $1 RETURNING *',
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "crna_question_option" WHERE "${index}" = $1 RETURNING *`,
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
        crna_question_option qo
    WHERE 
        qo.question_id = $1;
    `;
    const result = await pool.query(answersQuery, [id]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getAnswer(id) {
    const answersQuery = `
    SELECT 
        option AS answer
    FROM 
        crna_question_option
    WHERE 
        question_id = $1 AND option_status = 'correct';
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
        crna_question_option qo
    WHERE 
        qo.question_id = $1 and qo.option_status = '${CONSTANTS.CORRECT}';
    `;
    const result = await pool.query(answersQuery, [id]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }
  
  static async verifyOptionExistance(options) {
    try {
      // Build the SQL query dynamically using a loop
      let values = [];
      let queryParts = [];
      let index = 1;

      for (const option of options) {
          // Correct format for the VALUES clause
          queryParts.push(`($${index}::int, $${index + 1}::int)`);
          values.push(option.id, option.question_id);
          index += 2;
      }
      if(queryParts.length > 0) {
        // Complete the SQL query
            const query = `
            WITH provided_options (id, question_id) AS (
                VALUES ${queryParts.join(", ")}
            )
            SELECT 
                CASE 
                    WHEN COUNT(qp.id) = (SELECT COUNT(*) FROM provided_options) THEN true
                    ELSE false
                END AS all_options_exist
            FROM provided_options p
            LEFT JOIN crna_question_option qp ON p.id = qp.id AND p.question_id = qp.question_id;
        `;
        // Execute the query and return the result
        const result = await pool.query(query, values);
        return result.rows[0].all_options_exist;
      }
      return true
    } catch (error) {
      console.log('error in verify tag existance ')
      console.log(error)
    }
  }

  static async bulkInsert(dataArray) {
    if (!Array.isArray(dataArray) || dataArray.length === 0) {
      throw new Error("Data array is empty or invalid.");
    }
  
    const columns = Object.keys(dataArray[0]);
    const columnNames = columns.map(col => `"${col}"`).join(", ");
  
    // Build values string and parameters
    const valuePlaceholders = [];
    const values = [];
  
    dataArray.forEach((row, rowIndex) => {
      const rowPlaceholders = columns.map((_, colIndex) => {
        const paramIndex = rowIndex * columns.length + colIndex + 1;
        return `$${paramIndex}`;
      });
      valuePlaceholders.push(`(${rowPlaceholders.join(", ")})`);
      values.push(...columns.map(col => row[col]));
    });
  
    const insertQuery = `
      INSERT INTO "crna_question_option" (${columnNames})
      VALUES ${valuePlaceholders.join(", ")};
    `;
  
    const result = await pool.query(insertQuery, values);
    return result;
  }
  
}

module.exports = { CrnaQuestionOptionDal };

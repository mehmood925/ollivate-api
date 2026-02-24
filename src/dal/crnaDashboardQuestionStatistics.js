const { DateTime } = require('luxon');
const pool = require('../utils/database');

class CRNADashboardQuestionStatisticsDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "crna_dashboard_question_statistics" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "crna_dashboard_question_statistics" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async updateById(id, columns, values) {
    let setClause = columns
      .map((column, index) => `${column} = '${values[index]}'`)
      .join(', ');
    setClause += `,"updated_at" = '${DateTime.now().toFormat(
      'yyyy-MM-dd HH:mm:ss.SSS',
    )}'`;
    const query = `UPDATE "crna_dashboard_question_statistics" SET ${setClause} WHERE id = '${id}'`;
    const result = await pool.query(query);
    return result;
  }

  static async fetchByQuery(query) {
    const { paginatedQuery, countQuery } = query;
    const result = await pool.query(paginatedQuery);
    const count = await pool.query(countQuery);
    return {
      row_count: result.rowCount,
      total_row_count: count.rows[0].total_row_count * 1,
      rows: result.rows,
    };
  }

  static async generateQuestionStatisticsQuery(params) {
    const { page, limit, filters } = params;
    const { name, categoryId, sortBy, sortByTime, flagged } = filters;
    const offset = (page - 1) * limit;
    const orderByClause = this.setOrderByClause(sortBy);
    const timeOrderByClause = this.setTimeOrderByClause(sortByTime);
    let baseQuery = `
    SELECT 
      question_id AS id,
      title,
      category_id,
      category_title,
      option_1_title,
      option_1_percentage,
      option_2_title,
      option_2_percentage,
      option_3_title,
      option_3_percentage,
      option_4_title,
      option_4_percentage,
      report_count,
      avg_time_spent,
      correct_attempts_percentage,
      incorrect_attempts_percentage,
      hint_percentage
      FROM "crna_dashboard_question_statistics"
    `;

    const whereClauses = [];

    if (name) {
      whereClauses.push(`
      title ILIKE '%${name}%'
      `);
    }

    if (Array.isArray(categoryId) && categoryId.length > 0) {
      const sqlInClause = `(${categoryId.join(', ')})`;
      whereClauses.push(`
        (category_id IN ${sqlInClause})
        `);
    }
    
    if (flagged === true) {
      whereClauses.push(`report_count > 0`);
    }
    else if (flagged === false) {
      whereClauses.push(`report_count = 0`);
    }

    if (whereClauses.length > 0) {
      baseQuery += ' WHERE ' + whereClauses.join(' AND ');
    }

    let countQuery = `SELECT COUNT(*) AS total_row_count 
    FROM (${baseQuery}) AS subquery `;

    if (timeOrderByClause) {
      baseQuery += `
      ORDER BY ${orderByClause}, ${timeOrderByClause}
      `;
    }
    else {
      baseQuery += `
      ORDER BY ${orderByClause}
      `;  
    }

    const paginatedQuery = `${baseQuery} LIMIT ${limit} OFFSET ${offset};`;
    return {
      paginatedQuery,
      countQuery,
    };
  }

  static setOrderByClause(sortBy) {
    let orderByClause;
    switch (sortBy) {
      case 'maximum_correct_answers':
        orderByClause = 'correct_attempts_percentage DESC';
        break;
      case 'maximum_incorrect_answers':
        orderByClause = 'incorrect_attempts_percentage DESC';
        break;
      case 'minimum_correct_answers':
        orderByClause = 'correct_attempts_percentage ASC';
        break;
      case 'minimum_incorrect_answers':
        orderByClause = 'incorrect_attempts_percentage ASC';
        break;
      default:
        orderByClause = 'correct_attempts_percentage DESC';
    }
    return orderByClause;
  }

  static setTimeOrderByClause(sortByTime) {
    let timeOrderByClause;
    if (sortByTime === 'maximum') timeOrderByClause = 'avg_time_spent DESC';
    else timeOrderByClause = 'avg_time_spent ASC';
    return timeOrderByClause;
  }
}

module.exports = { CRNADashboardQuestionStatisticsDal };

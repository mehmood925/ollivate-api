const { DateTime } = require('luxon');
const pool = require('../utils/database');

class DashboardQuestionStatisticsDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "dashboard_question_statistics" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "dashboard_question_statistics" WHERE "${index}" = $1`;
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
    const query = `UPDATE "dashboard_question_statistics" SET ${setClause} WHERE id = '${id}'`;
    const result = await pool.query(query);
    return result;
  }

  static async countQuestionStatisticsQueryWithCategory(params) {
    const { name, categoryId } = params;
    let query = `SELECT count(*) FROM "dashboard_question_statistics"`;
    if (name || categoryId) {
      query += `
      WHERE
      `;
      if (name && !categoryId)
        query += `
      title ILIKE '%${name}%'
      `;
      if (categoryId && !name) {
        const sqlInClause = `(${categoryId.join(', ')})`;
        query += `
        (category_id IN ${sqlInClause})
        `;
      }
      if (categoryId && name) {
        const sqlInClause = `(${categoryId.join(', ')})`;
        query += `
        title ILIKE '%${name}%' AND (category_id IN ${sqlInClause})
        `;
      }
    }
    const result = await pool.query(query);

    if (result.rows.length === 0) return null;
    return result.rows[0].count * 1;
  }

  static async generateQuestionStatisticsQueryWithCategory(params) {
    const { page, limit, name, categoryId, sortBy, sortByTime } = params;
    const offset = (page - 1) * limit;
    const orderByClause = this.setOrderByClause(sortBy);
    const timeOrderByClause = this.setTimeOrderByClause(sortByTime);
    let query = `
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
      FROM "dashboard_question_statistics"
    `;
    if (name || categoryId) {
      query += `
      WHERE
      `;
      if (name && !categoryId)
        query += `
      title ILIKE '%${name}%'
      `;
      if (categoryId && !name) {
        const sqlInClause = `(${categoryId.join(', ')})`;
        query += `
        (category_id IN ${sqlInClause})
        `;
      }
      if (categoryId && name) {
        const sqlInClause = `(${categoryId.join(', ')})`;
        query += `
        title ILIKE '%${name}%' AND (category_id IN ${sqlInClause})
        `;
      }
    }
    if (timeOrderByClause)
      query += `
    ORDER BY ${orderByClause}, ${timeOrderByClause} LIMIT ${limit} OFFSET ${offset};
    `;
    else
      query += `
    ORDER BY ${orderByClause} LIMIT ${limit} OFFSET ${offset};
    `;

    const result = await pool.query(query);
    return result.rows;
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

module.exports = { DashboardQuestionStatisticsDal };

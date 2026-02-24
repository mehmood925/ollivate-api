const pool = require('../utils/database');

class UserQuestionTimelineDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_question_timeline" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "user_question_timeline" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "user_question_timeline" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async generateReportQueryWithDomainId(params) {
    const { startDate, endDate } = params.range;
    const { domain } = params;
    const query = `
      SELECT 
        uqt.question_id AS id,
        uqt.status
        FROM
        user_question_timeline uqt
      INNER JOIN tag t on uqt.question_id = t.id
      INNER JOIN tag_tag_rel ttr on t.id = ttr.tag_id
      WHERE 
      split_part(ttr.tag_search_index, '-', 1) = '${domain}'
      AND uqt.created_at BETWEEN '${startDate}' AND '${endDate}'
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async generateReportQueryWithoutDomainId(params) {
    const { startDate, endDate } = params.range;
    const query = `
    SELECT 
      question_id AS id, status
    FROM 
      user_question_timeline
    WHERE 
    created_at BETWEEN '${startDate}' AND '${endDate}'
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async getUserSpentTime(params) {
    const { userId, startLimit } = params;
    startLimit.setUTCHours(0, 0, 0, 0);
    const formattedDate = startLimit
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ');

    const query = `SELECT SUM(total_time_spent) AS time FROM user_question_timeline WHERE user_id = ${userId} AND created_at >= '${formattedDate}';`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    if (result.rows[0].time === 0) return null;
    return result.rows[0].time;
  }
}

module.exports = { UserQuestionTimelineDal };

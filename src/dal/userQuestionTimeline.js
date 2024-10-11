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
    const { domainId } = params;
    const query = `
    WITH RECURSIVE hierarchy AS (
      SELECT 
        id,
        title,
        type,
        parent_id
      FROM 
        tag
      WHERE 
        id = ${domainId}

      UNION ALL

      SELECT 
        t.id,
        t.title,
        t.type,
        t.parent_id
      FROM 
        tag t
      INNER JOIN 
        hierarchy h ON t.parent_id = h.id
    )
    SELECT 
      question_id AS id, status
    FROM 
      user_question_timeline u
    INNER JOIN 
      hierarchy h ON u.question_id = h.id
    WHERE 
      h.type = 'question'
      AND h.id IN (
        SELECT 
          id 
        FROM 
          hierarchy
      )
      AND u.created_at BETWEEN '${startDate}' AND '${endDate}'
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

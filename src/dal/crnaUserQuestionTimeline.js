const pool = require('../utils/database');

class CrnaUserQuestionTimelineDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "crna_user_question_timeline" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getUserQuestionTimeline(params) {
    const { userId, startLimit, recordsLimit=5 } = params;
    startLimit.setUTCHours(0, 0, 0, 0);
    const formattedDate = startLimit
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ');

    const query = `SELECT * FROM "crna_user_question_timeline" WHERE user_id = ${userId} AND created_at >= '${formattedDate}' ORDER BY created_at ASC LIMIT ${recordsLimit};`;
    const result = await pool.query(query);
    return result.rows;
  }
}

module.exports = { CrnaUserQuestionTimelineDal };

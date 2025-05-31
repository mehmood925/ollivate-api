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
    const { userId, startLimit, recordsLimit = 5 } = params;
    startLimit.setUTCHours(0, 0, 0, 0);
    const formattedDate = startLimit
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ');

    const query = `SELECT * FROM "crna_user_question_timeline" WHERE user_id = ${userId} AND created_at >= '${formattedDate}' ORDER BY created_at ASC LIMIT ${recordsLimit};`;
    const result = await pool.query(query);
    return result.rows;
  }

  static async getCrnaUserXPCount({ userId, assignedFrom }) {
    assignedFrom.setUTCHours(0, 0, 0, 0);
    const formattedDate = assignedFrom
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ');
  
    const query = `
      SELECT SUM(ct.linked_xp) AS count
      FROM crna_user_question_timeline cuqt
      JOIN crna_tag ct ON ct.id = cuqt.question_id
      WHERE cuqt.user_id = $1
        AND cuqt.status = 'correct'
        AND cuqt.created_at >= $2
    `;
  
    const result = await pool.query(query, [userId, formattedDate]);
    return parseInt(result.rows[0]?.count ?? 0, 10);
  }
  
}

module.exports = { CrnaUserQuestionTimelineDal };

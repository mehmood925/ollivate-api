const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');

class CrnaUserTagDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "crna_user_tag" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getTagUserTag(tagId, userId) {
    const query = `
      SELECT 
        t.id, t.title, t.type, ttr.parent_id, t.content,
        t.abbreviation, t.icon,
        t.status, 0 as progress, t.reference, t.total_no_of_questions,
        COALESCE(ut.user_answer_count, 0) AS user_answer_count  
        from crna_tag t inner join crna_tag_tag_rel ttr on (t.id = ttr.tag_id) 
        left join crna_user_tag ut on (t.id = ut.tag_id) AND ut.user_id = $2
        where t.id = $1 
    `;
    const result = await pool.query(query, [tagId, userId]);
    return result.rows[0];
  }

  static async getLessonUserTag(tagId, userId) {
    const query = `
      SELECT 
        ut.user_answer_count  
        from crna_tag t inner join crna_tag_tag_rel ttr on (t.id = ttr.tag_id) 
        inner join crna_user_tag ut on (t.id = ut.tag_id) AND ut.user_id = $2
        where t.id = $1 and ut.tag_type = 'topic'
    `;
    const result = await pool.query(query, [tagId, userId]);
    return result.rows[0];
  }
}

module.exports = { CrnaUserTagDal };

const pool = require('../utils/database');

class TagDal {
  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "tag" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getDataByParentAndType(parentId, type) {
    const query = `
        SELECT *
        FROM tag
        WHERE parent_id IS NOT NULL
        AND parent_id = $1
        AND type = $2;
      `;
    const result = await pool.query(query, [parentId, type]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async listQuestionsByLesson(lessonId) {
    const query = `
    SELECT 
      q.id AS question_id,
      q.title AS question_title,
      qm.id AS metadata_id,
      qm.question_type,
      qm.statement,
      qm.xp_linked,
      qm.image_url,
      qm.status AS metadata_status,
      qm.hint,
      qm.rational,
      qo.id AS option_id,
      qo.option AS option_text,
      qa.id AS answer_id,
      qa.option_id AS answer_option_id, 
      qo.option AS answer_option_text
    FROM 
      tag q
      JOIN question_metadata qm ON q.id = qm.question_id
      LEFT JOIN question_option qo ON q.id = qo.question_id
      LEFT JOIN question_answer qa ON q.id = qa.question_id AND qo.id = qa.option_id
    WHERE 
      q.parent_id = $1
    ORDER BY 
      q.id, qo.id, qa.id;
    `;
    const result = await pool.query(query, [lessonId]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }
}

module.exports = { TagDal };

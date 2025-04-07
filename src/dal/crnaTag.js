const { DateTime } = require('luxon');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');

class CrnaTagDal {
  static async getAllByIndex(index, value, role) {
    let query = `SELECT * FROM "crna_tag" WHERE "${index}" = $1`;
    if (role === CONSTANTS.USER) {
      query += `
          AND status = 'active'
        `;
    }
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getTopics() {
    const query = `
      SELECT t.id, t.title, t.type, ttr.parent_id, t.total_no_of_questions, t.sort_order,
      t.abbreviation, t.icon, 0 AS progress  
      FROM "crna_tag" t 
      inner join "crna_tag_tag_rel" ttr 
      on (t.id = ttr.tag_id) 
      WHERE t.type = 'topic'
      AND t.status = 'active' 
      ORDER BY 
      t.id ASC;
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async verifyTagExistance(tags) {
    try {
      // Build the SQL query dynamically using a loop
      let values = [];
      let queryParts = [];
      let index = 1;

      for (const tag of tags) {
        // Correct format for the VALUES clause
        queryParts.push(`($${index}::int, $${index + 1})`);
        values.push(tag.id, tag.type);
        index += 2;
      }
      if (queryParts.length > 0) {
        // Complete the SQL query
        const query = `
          WITH provided_tags (id, type) AS (
              VALUES ${queryParts.join(', ')}
          )
          SELECT 
              CASE 
                  WHEN COUNT(t.id) = (SELECT COUNT(*) FROM provided_tags) THEN true
                  ELSE false
              END AS all_tags_exist
          FROM provided_tags p
          LEFT JOIN crna_tag t ON p.id = t.id AND p.type = t.type;
      `;

        // Execute the query and return the result
        const result = await pool.query(query, values);
        return result.rows[0].all_tags_exist;
      }
      return true;
    } catch (error) {
      console.log('error in verify tag existance ');
      console.log(error);
    }
  }

  static async getTopicByIdForMapscreen(topicId) {
    const query = `
      SELECT t.id, t.title, t.type, ttr.parent_id, t.total_no_of_questions, t.sort_order, 
      t.abbreviation, t.icon, 0 AS progress 
      FROM "crna_tag" t inner join "crna_tag_tag_rel" ttr 
      on (t.id = ttr.tag_id) 
      WHERE t.type = 'topic'
      AND t.status = 'active'
      AND t.id = ${topicId} 
      ORDER BY 
      t.id ASC;
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async getDirectDescendents(parentId, userId) {
    const query = `
      SELECT DISTINCT t.id, t.title, t.type, ttr.parent_id,
      t.abbreviation, t.icon, t.reference, t.status, t.total_no_of_questions, ut.user_answer_count,
      0 as progress from crna_tag t 
      inner join crna_tag_tag_rel ttr on (t.id = ttr.tag_id) 
      left join crna_user_tag ut on (t.id = ut.tag_id) AND ut.user_id = $2
      where ttr.parent_id = $1 order by t.title
    `;
    const result = await pool.query(query, [parentId, userId]);
    if (result.rows.length === 0) return null;
    return result.rows;
  }
}

module.exports = { CrnaTagDal };

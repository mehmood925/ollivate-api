const { DateTime } = require('luxon');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { logger } = require('../utils/logger');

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

  static async getCategories() {
    const query = `
      SELECT t.id, t.title, t.content, t.type, ttr.parent_id, t.total_no_of_questions, t.sort_order,
      t.abbreviation, t.icon, 0 AS progress  
      FROM "crna_tag" t 
      inner join "crna_tag_tag_rel" ttr 
      on (t.id = ttr.tag_id) 
      WHERE t.type = 'category'
      AND t.status = 'active' 
      ORDER BY 
      t.id ASC;
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async getTopics() {
    const query = `
      SELECT t.id, t.title, t.content, t.type, ttr.parent_id, t.total_no_of_questions, t.sort_order,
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

  static async getCategoryByIdForMapscreen(categoryId) {
    const query = `
      SELECT t.id, t.title, t.type, ttr.parent_id, t.total_no_of_questions, t.sort_order, 
      t.abbreviation, t.icon, 0 AS progress 
      FROM "crna_tag" t inner join "crna_tag_tag_rel" ttr 
      on (t.id = ttr.tag_id) 
      WHERE t.type = 'category'
      AND t.status = 'active'
      AND t.id = ${categoryId} 
      ORDER BY 
      t.id ASC;
    `;
    const result = await pool.query(query);
    return result.rows;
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
      SELECT DISTINCT t.created_at, t.id, t.title, t.type, ttr.parent_id, ut.aana_evaluation_form_status, ut.submission_date,
      t.abbreviation, t.icon, t.reference, t.status, 
      t.total_no_of_questions, COALESCE(ut.user_answer_count, 0) AS user_answer_count,
      0 as progress from crna_tag t 
      inner join crna_tag_tag_rel ttr on (t.id = ttr.tag_id) 
      left join crna_user_tag ut on (t.id = ut.tag_id) AND ut.user_id = $2
      where ttr.parent_id = $1 order by t.created_at ASC
    `;
    const result = await pool.query(query, [parentId, userId]);
    if (result.rows.length === 0) return null;
    return result.rows;
  }

  static async getByIndexWithOptions(index, value) {
    const query = `
        SELECT 
          t.*, 
          ttr.tag_search_index,
          JSON_AGG(
          JSONB_BUILD_OBJECT(
            'optionId', qo.id,
            'optionText', qo.option
          )
        ) AS options
        FROM crna_tag t
        JOIN crna_tag_tag_rel ttr ON t.id = ttr.tag_id 
        LEFT JOIN crna_question_option qo ON qo.question_id = t.id
        WHERE t.${index} = $1 
        GROUP BY t.id, ttr.tag_search_index
    `;
    const result = await pool.query(query, [value]);
    if (!result.rows.length) return null;
    return result.rows[0];
  }

  static async listQuestionsByLesson(lessonId) {
    const query = `
    SELECT 
    q.id AS question_id,
    q.title AS question_title,
    q.reference,
    q.format as question_type,
    q.title as statement,
    COALESCE(q.icon, '') AS icon,
    COALESCE(q.images_url->>'hintUrl', '') AS hint_url,
    COALESCE(q.images_url->>'rationaleUrl', '') AS rationale_url,
    q.status as metadata_status,
    q.hint,
    q.rationale as rational,
    q.version AS question_version,
    json_agg(
        jsonb_build_object(
            'optionId', qo.id,
            'optionText', qo.option
        )
    ) AS options
    FROM 
      crna_tag q 
      INNER JOIN crna_tag_tag_rel ttr on q.id = ttr.tag_id 
      INNER JOIN crna_question_option qo ON q.id = qo.question_id
    WHERE 
        ttr.parent_id = $1 AND q.status = 'active'
    GROUP BY 
        q.id
    ORDER BY 
        q.id;
    `;
    const result = await pool.query(query, [lessonId]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getByIndex(index, value) {
    const query = `SELECT t.*, ttr.tag_search_index FROM crna_tag t inner join crna_tag_tag_rel ttr on t.id = ttr.tag_id WHERE t.${index} = $1 `;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getParentDataInHierarchy(directParentId) {
    const query = `
    WITH RECURSIVE ancestors AS (
      SELECT 
          t.*, ttr.parent_id 
      FROM 
          crna_tag t 
      INNER JOIN 
          crna_tag_tag_rel ttr ON t.id = ttr.tag_id 
      WHERE 
          t.id = $1 
  
      UNION ALL 
  
      SELECT 
          t.*,  ttr.parent_id 
      FROM 
          crna_tag t 
      INNER JOIN 
          crna_tag_tag_rel ttr ON t.id = ttr.tag_id 
      INNER JOIN 
          ancestors a ON a.parent_id = t.id 
      )
      SELECT * FROM ancestors;
    `;
    const result = await pool.query(query, [directParentId]);
    if (result.rows.length === 0) return null;
    return result.rows;
  }

  static async updateStats({
    questionId,
    questionType,
    wrongCount,
    rightCount,
    totalAttempts,
    totalTimeSpent,
    hintCount,
  }) {
    const query = `UPDATE crna_tag SET
      incorrect_attempts = incorrect_attempts + $3, 
      correct_attempts = correct_attempts + $4, 
      total_attempts = total_attempts + $5, 
      time_spent = time_spent + $6, 
      hint_count = hint_count + $7 
      WHERE id = $1 
      AND format = $2
    `;
    const result = await pool.query(query, [
      questionId,
      questionType,
      wrongCount,
      rightCount,
      totalAttempts,
      totalTimeSpent,
      hintCount,
    ]);
    return result.rows[0];
  }

  static async getParent(tag_id) {
    const query = `SELECT 
            p.id AS parent_id,
            p.title AS parent_title,
            p.type AS parent_type,
            p.format AS parent_format
          FROM crna_tag_tag_rel r
          JOIN crna_tag p ON r.parent_id = p.id
          WHERE r.tag_id = $1;
`;
    const result = await pool.query(query, [
      tag_id
    ]);
    return result.rows[0];

  }

  static async getCERedeemedTags(params) {
    const { filter={}, pagination={} } = params
    const { limit, skip } = pagination;

    let qParams = [];
    let whereClauses = `1=1`;
    
    Object.keys(filter).map((col, indx) => whereClauses +=` AND ${col} = $${indx + 1}`)
    if(Object.values(filter).length) qParams = [...Object.values(filter)]

    let query = `SELECT 
      ct.id,
      ct.title,
      ct.ce_credits,
      cut.aana_evaluation_form_response,
      cut.aana_evaluation_form_status
      FROM
      crna_tag ct
      JOIN crna_user_tag cut 
      ON ct.id=cut.tag_id 
      WHERE ${whereClauses}
      ORDER BY cut.created_at DESC
    `;

    if(typeof skip == "number" && typeof limit == "number") query += `  OFFSET ${skip} LIMIT ${limit}`

    const result = await pool.query(query, qParams);
    return result.rows;
  }

  static async getCEPendingTags(params) {
    const { filter={}, pagination={} } = params
    const { limit, skip } = pagination;

    let qParams = [];
    let whereClauses = `1=1`;
    
    Object.keys(filter).map((col, indx) => whereClauses +=` AND ${col} = $${indx + 1}`)
    if(Object.values(filter).length) qParams = [...Object.values(filter)]

    let query = `SELECT 
      ct.id,
      ct.title,
      ct.ce_credits,
      cut.submission_date,
      ct.total_no_of_questions,
      cut.user_answer_count,
      cut.aana_evaluation_form_status,
      ttr.parent_id
      FROM
      crna_tag ct
      JOIN crna_user_tag cut 
      ON ct.id=cut.tag_id 

      JOIN crna_tag_tag_rel ttr
      ON ct.id = ttr.tag_id
      
      WHERE ${whereClauses}
      AND (cut.aana_evaluation_form_status IS NULL OR cut.aana_evaluation_form_status='${CONSTANTS.AANA_STATUSES.FAILED}')
      ORDER BY cut.created_at DESC
    `;

    if(typeof skip == "number" && typeof limit == "number") query += `  OFFSET ${skip} LIMIT ${limit}`
    const result = await pool.query(query, qParams);

    return result.rows;
  }


  static async isTagOfType(id, type) {
    const query = `
      SELECT * FROM crna_tag
        WHERE 
          id = $1
          AND type = $2
    `;

    const result = await pool.query(query, [id, type]);
    return result.rows.length;
  }

  static async getAllTagsHierarchy(userId) {
    const query = `
      SELECT 
        t.id, t.title, t.type, ttr.parent_id, t.sort_order, t.content, 
        t.total_no_of_questions,
        t.abbreviation, t.icon, ut.user_answer_count,
        t.content, ut.submission_date, ut.aana_evaluation_form_status,
        0 AS progress 
      FROM "crna_tag" t
      INNER JOIN crna_tag_tag_rel ttr ON t.id = ttr.tag_id
      LEFT JOIN crna_user_tag ut ON t.id = ut.tag_id AND ut.user_id = $1
      WHERE t.status = 'active' AND t.type IN ('topic', 'level', 'lesson', 'feedback-lesson', 'category' )
      ORDER BY t.id ASC
    `;
    const result = await pool.query(query, [userId]);
    return result.rows;
  }

  static async getTagHierarchy(params) {

    const query = `
        WITH RECURSIVE tag_hierarchy AS (
        -- Start with the root tag (e.g., topic 27)
        SELECT 
          t.id, t.title, t.type, 
          t.total_no_of_questions,
          t.status,
          t.id AS root_id,
          NULL::INT AS parent_id,
          0 AS level
        FROM crna_tag t
        WHERE t.id = $1

        UNION ALL

        -- Recursively find children of the current tag
        SELECT 
          child.id, child.title, child.type,
          child.total_no_of_questions,
          child.status,
          th.root_id,
          rel.parent_id,
          th.level + 1
        FROM crna_tag_tag_rel rel
        JOIN crna_tag child ON child.id = rel.tag_id
        JOIN tag_hierarchy th ON rel.parent_id = th.id
        WHERE child.status = 'active'
      )

      SELECT 
        th.*, 
        ut.user_answer_count, 
        ut.submission_date, 
        ut.aana_evaluation_form_status,
        0 AS progress
      FROM tag_hierarchy th
      LEFT JOIN crna_user_tag ut ON th.id = ut.tag_id AND ut.user_id = $2
      WHERE th.type IN ('topic', 'level', 'lesson', 'feedback-lesson', 'category')
    `;
    const result = await pool.query(query, params);
    return result.rows;
  }
  
  static async addReasonAndIncrementReportCountById(id, obj) {
    const query = `
        UPDATE "crna_tag" 
        SET flag_reason = flag_reason || $1::jsonb[], report_count = report_count + 1
        WHERE id = $2;
    `;
    const result = await pool.query(query, [[obj], id]);
    return result;
  }

  static async getTagAndTagTagRel(id) {
      const query = `SELECT t.*, ttr.tag_search_index, ttr.parent_id, ttr.id as tag_tag_id  FROM "crna_tag" t 
      INNER JOIN crna_tag_tag_rel ttr on (t.id = ttr.tag_id) 
      WHERE t.id = $1`;
      const result = await pool.query(query, [id]);
      if (result.rows.length === 0) return null;
      return result.rows[0];
  }

  static async getCrnaTagSearchIndex(params) {
    const query = `SELECT tag_search_index FROM "crna_tag_tag_rel" WHERE tag_id = ${params}`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0].tag_search_index;
  }
      
  static async updateById(id, array) {
    logger.info(`Updating crna_tag having id: ${id} with data: ${JSON.stringify(array)}`)
    let columns = '';
    array.forEach((element) => {
      if (typeof element.value !== 'string')
        columns += `"${element.column}" = ${element.value},`;
      else columns += `"${element.column}" = '${element.value}',`;
    });
    columns += `"updated_at" = '${DateTime.now().toFormat(
      'yyyy-MM-dd HH:mm:ss.SSS',
    )}'`;
    const query = `UPDATE "crna_tag" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    logger.info(`Result of updateById is: ${JSON.stringify(result.rows)}`)
    return result;
  }

  static async updateJSONById(id, array) {
    logger.info(`Updating crna_tag having id: ${id} with data: ${JSON.stringify(array)}`)
    let value = array[0].value === 'null' ? 'null' : `$1::jsonb`;
    logger.info(`value in updateJSONById is: ${value}`)
    const query = `UPDATE "crna_tag" SET ${array[0].column} = jsonb_set(COALESCE(${array[0].column}, '{}'), '{${array[0].nested}}', ${value}, true) WHERE id = ${id};`;
    const params = array[0].value === 'null' ? [] : [JSON.stringify(array[0].value)];
    const result = await pool.query(query, params);
    logger.info(`Result of updateJSONById is: ${JSON.stringify(result.rows)}`)
    return result;
  }

}

module.exports = { CrnaTagDal };

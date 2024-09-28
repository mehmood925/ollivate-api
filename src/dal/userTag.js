const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');

class UserTagDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_tag" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "user_tag" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async updateCompleteDirectDes(childId) {
    const query = `
      UPDATE "user_tag"
      SET completed_direct_dependents = completed_direct_dependents + 1
      WHERE user_tag.tag_id = (
        SELECT ttr.parent_id 
        FROM "user_tag" ut
        INNER JOIN "tag_tag_rel" ttr ON ut.tag_id = ttr.tag_id
        WHERE ut.tag_id = $1 
      ) RETURNING * ;
      `;
    const result = await pool.query(query, [childId]);
    if (result.rows.length === 0) return null;
    return result.rows;
  }

  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "user_tag" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async updateById(id, array) {
    let columns = '';
    array.forEach((element) => {
      if (typeof element.value !== 'string')
        columns += `"${element.column}" = ${element.value},`;
      else columns += `"${element.column}" = '${element.value}',`;
    });
    columns += `"updated_at" = '${DateTime.now().toFormat(
      'yyyy-MM-dd HH:mm:ss.SSS',
    )}'`;
    const query = `UPDATE "user_tag" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async updateByTagId(tag_id, array) {
    let columns = '';
    array.forEach((element) => {
      if (typeof element.value !== 'string')
        columns += `"${element.column}" = ${element.value},`;
      else columns += `"${element.column}" = '${element.value}',`;
    });
    columns += `"updated_at" = '${DateTime.now().toFormat(
      'yyyy-MM-dd HH:mm:ss.SSS',
    )} '`;
    const query = `UPDATE user_tag SET ${columns} WHERE 'tag_id' = $1 `;
    const result = await pool.query(query, [tag_id]);
    return result;
  }

  static async deleteById(id) {
    const result = await pool.query(
      'DELETE FROM "user_tag" WHERE id = $1 RETURNING *',
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "user_tag" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async updateTagStatus(tagId, userId, tagType, status) {
    const query = `
    WITH completed_check AS (
      SELECT 
      CASE 
        WHEN COUNT(*) = 0 THEN FALSE  -- If no rows are found, return FALSE
        ELSE COUNT(*) = COUNT(CASE WHEN status = $4 THEN 1 END)  -- Otherwise, check if all are 'completed'
      END AS all_completed
      FROM (
        SELECT ut.*, ttr.parent_id 
        FROM "user_tag" ut
        INNER JOIN "tag_tag_rel" ttr ON ut.tag_id = ttr.tag_id
        WHERE ttr.parent_id = $1
      ) AS sub_query
    )
    UPDATE "user_tag" ut
        SET status = CASE
          WHEN (SELECT all_completed FROM completed_check) THEN $4 
        ELSE status
      END
      FROM "tag_tag_rel" ttr
      WHERE ut.tag_id = ttr.tag_id
        AND ut.tag_id = $1
        AND ut.user_id = $2
        AND ut.tag_type = $3
      RETURNING *
  `;

    const values = [tagId, userId, tagType, status];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async listUserTopics(userId, tagType) {
    const query = `
      SELECT 
        ut.id AS user_tag_id,
        ut.tag_id AS topic_tag_id,
        topic.title AS topic_title,
        ut.parent_id AS category_tag_id,
        category.title AS category_title,
        ut.status AS topic_status
      FROM 
          user_tag ut
      LEFT JOIN 
          tag category ON ut.parent_id = category.id AND category.status = 'active'
      LEFT JOIN 
          tag topic ON ut.tag_id = topic.id AND topic.status = 'active'
      WHERE 
          ut.user_id = $1
          AND ut.tag_type = $2;
    `;
    const result = await pool.query(query, [userId, tagType]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getCompletedLevelCount(parentId, tagType, userId, status) {
    const query = `
       SELECT 
        CAST(COUNT(*) AS INTEGER) AS completed_level_count
      FROM 
        user_tag
      WHERE 
        parent_id = $1
        AND tag_type = $2
        AND user_id = $3
        AND status = $4;
    `;
    const result = await pool.query(query, [parentId, tagType, userId, status]);
    if (result.rows.length === 0) return [];
    return result.rows[0].completed_level_count;
  }

  static async getDataByParentId(userId, parentId, tagType) {
    const query = `
      SELECT ut.*, ttr.parent_id 
      FROM "user_tag" ut inner join "tag_tag_rel" ttr 
      on (ut.tag_id = ttr.tag_id)
      WHERE ttr.parent_id = $1
        AND ut.user_id = $2
        AND ut.tag_type = $3;
    `;
    const values = [parentId, userId, tagType];
    const result = await pool.query(query, values);
    return result.rows;
  }

  static async updateAnswerCount(count, tagId, userId) {
    const query = `
    WITH RECURSIVE hierarchy AS (
      -- Base case
      SELECT 
          ut.id, 
          ut.tag_id, 
          ut.tag_type,
          ttr.parent_id 
      FROM "user_tag" ut 
      INNER JOIN "tag_tag_rel" ttr ON ut.tag_id = ttr.tag_id 
      WHERE 
          ut.tag_id = $2 
          AND ut.user_id = $3 
  
      UNION ALL
  
      -- Recursive case
      SELECT 
          ut.id, 
          ut.tag_id, 
          ut.tag_type,
          ttr.parent_id
      FROM "user_tag" ut 
      INNER JOIN "tag_tag_rel" ttr ON ut.tag_id = ttr.tag_id 
      INNER JOIN hierarchy h ON h.parent_id = ut.tag_id
  )
  UPDATE "user_tag" ut
  SET user_answer_count = user_answer_count + $1
  FROM hierarchy h
  WHERE ut.id = h.id
  RETURNING ut.*;
  `;

    const values = [count, tagId, userId];
    const result = await pool.query(query, values);
    return result.rows;
  }

  static async listDomainsWithStats(userId) {
    const query = `
    SELECT 
      t.id AS domain_id,
      t.title AS domain_title,
      t.total_no_of_questions,
      COALESCE(ut.user_answer_count, 0) AS user_answer_count,
      CASE 
        WHEN t.total_no_of_questions > 0 THEN 
          COALESCE((ut.user_answer_count::float / t.total_no_of_questions) * 100, 0)
        ELSE 0
      END AS completion_percentage,
      COALESCE(ut.status, 'start') AS status
    FROM 
      tag t
    LEFT JOIN 
      user_tag ut 
    ON 
      t.id = ut.tag_id 
      AND ut.user_id = $1 
      AND ut.tag_type = 'domain'
    WHERE 
      t.type = 'domain' AND t.status = 'active';
  `;

    const result = await pool.query(query, [userId]);
    return result.rows;
  }

  static async listCategoriesWithStats(userId, domainId) {
    const query = `
    SELECT 
      c.id AS category_id,
      c.title AS category_title,
      c.total_no_of_questions,
      COALESCE(ut.user_answer_count, 0) AS user_answer_count,
      CASE 
        WHEN c.total_no_of_questions > 0 THEN 
          COALESCE((ut.user_answer_count::float / c.total_no_of_questions) * 100, 0)
        ELSE 0
      END AS completion_percentage,
      COALESCE(ut.status, 'start') AS status
    FROM 
      tag c
    LEFT JOIN 
      user_tag ut 
    ON 
      c.id = ut.tag_id 
      AND ut.user_id = $1 
      AND ut.tag_type = 'category'
    WHERE 
      c.type = 'category'
      AND c.parent_id = $2 AND c.status = 'active';
  `;

    const result = await pool.query(query, [userId, domainId]);
    return result.rows;
  }

  static async listTopicsWithStats(userId, categoryId) {
    const query = `
    SELECT 
      t.id AS topic_id,
      t.title AS topic_title,
      t.total_no_of_questions,
      COALESCE(ut.user_answer_count, 0)::INTEGER AS user_answer_count,
      CASE 
        WHEN t.total_no_of_questions > 0 THEN 
          COALESCE((ut.user_answer_count::FLOAT / t.total_no_of_questions) * 100, 0)::FLOAT
        ELSE 0::FLOAT
      END AS completion_percentage,
      COALESCE(ut.status, 'start') AS status,
      COUNT(l.id)::INTEGER AS total_levels,
      COALESCE(SUM(CASE WHEN ul.id IS NOT NULL THEN 1 ELSE 0 END), 0)::INTEGER AS completed_levels
    FROM 
      tag t
    LEFT JOIN 
      tag l ON l.parent_id = t.id AND l.type = 'level'
    LEFT JOIN 
      user_tag ut ON t.id = ut.tag_id AND ut.user_id = $1 AND ut.tag_type = 'topic'
    LEFT JOIN 
      user_tag ul ON l.id = ul.tag_id AND ul.user_id = $1 AND ul.tag_type = 'level' AND ul.status = 'completed'
    WHERE 
      t.type = 'topic'
      AND t.parent_id = $2
      AND t.status = 'active'
    GROUP BY 
      t.id, ut.user_answer_count, t.total_no_of_questions, ut.status;
  `;
    const result = await pool.query(query, [userId, categoryId]);
    return result.rows;
  }

  static async getDataByUserAndTagId(params) {
    const { tagId, userId } = params;
    const query = `
      SELECT ut.*, ttr.parent_id, ttr.tag_search_index 
      FROM "user_tag" ut
      INNER JOIN "tag_tag_rel" ttr 
      ON (ut.tag_id = ttr.tag_id)
      WHERE ut.tag_id = $1
      AND ut.user_id = $2;
    `;
    const values = [tagId, userId];
    const result = await pool.query(query, values);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getUserTagsByUserId(userId) {
    const query = `
    SELECT 
      ut.id, ut.user_id, ut.tag_id, ttr.parent_id, 
      ut.tag_type, ut.user_answer_count
    FROM 
      user_tag ut inner join tag_tag_rel ttr 
      on (ut.id = ttr.tag_id)
    WHERE 
      ut.user_id = ${userId};
  `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async getTagUserTag(tagId, userId) {
    const query = `
      SELECT 
        t.id, t.title, t.type, ttr.parent_id, t.total_no_of_questions,
        t.abbreviation, t.icon, 
        COALESCE(ut.user_answer_count, 0) as user_answer_count, 
        t.direct_children, t.status, 0 as progress 
        from tag t inner join tag_tag_rel ttr on (t.id = ttr.tag_id) 
        left join user_tag ut on (t.id = ut.tag_id) AND ut.user_id = $2
        where t.id = $1 
    `;
    const result = await pool.query(query, [tagId, userId]);
    return result.rows[0];
  }

  static async getParentDataInHierarchy(id) {
    try {
      const query = `
        WITH RECURSIVE ancestors AS (
          -- Base case: select the initial rows
          SELECT 
              ut.*, 
              ttr.parent_id 
          FROM 
              user_tag ut
          INNER JOIN 
              tag_tag_rel ttr ON ut.tag_id = ttr.tag_id
          WHERE 
              ut.tag_id = $1
        
          UNION ALL 
        
          -- Recursive case: select ancestors based on previous result
          SELECT 
              ut.*, 
              ttr.parent_id 
          FROM 
              user_tag ut 
          INNER JOIN 
              tag_tag_rel ttr ON ut.tag_id = ttr.tag_id 
          INNER JOIN 
              ancestors a ON a.parent_id = ut.tag_id
        )
        -- Final result: return all ancestors
        SELECT *
        FROM ancestors ut
        ORDER BY ut.tag_id;
      
        `;
      const result = await pool.query(query, [id]);
      if (result.rows.length === 0) return null;
      return result.rows;
    } catch (error) {
      console.log('getParentDataInHierarchy ');
      console.log(error);
    }
  }

  static async allQuestionsAnswered(id) {
    const query = `
    SELECT 
          BOOL_OR(ut.total_questions = ut.user_answer_count) AS all_questions_answered
      FROM 
          user_tag ut
      INNER JOIN 
          tag_tag_rel ttr ON ut.tag_id = ttr.tag_id
      WHERE 
          ut.tag_id = $1 
    `;
    const result = await pool.query(query, [id]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }
  static async getCompletedUserTags(tagId) {
    const query = ` 
      select 
      CAST(COUNT(*) AS INTEGER) AS user_tag_count 
      from user_tag ut 
      inner join tag_tag_rel ttr on (ut.tag_id = ttr.tag_id) 
      where ut.status = '${CONSTANTS.COMPLETED}' 
      and ttr.parent_id = $1
    `;
    const result = await pool.query(query, [tagId]);
    if (result.rows.length === 0) return null;
    return result.rows[0].user_tag_count;
  }

  static async findCurrentDayProgress(params) {
    const { userId } = params;
    let currentTime = new Date(Date.now());
    currentTime.setHours(0, 0, 0, 0);
    const formattedDate = currentTime.toISOString().slice(0, 19).replace('T', ' ');
    const query = `SELECT SUM(user_answer_count) AS count FROM user_tag WHERE user_id = ${userId} AND tag_type = 'lesson' AND created_at >= '${formattedDate}';`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0].count;
  }
}

module.exports = { UserTagDal };

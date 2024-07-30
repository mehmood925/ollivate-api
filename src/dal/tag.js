const { DateTime } = require('luxon');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');

class TagDal {
  static async getAllByIndex(index, value, role) {
    let query = `SELECT * FROM "tag" WHERE "${index}" = $1`;
    if (role === CONSTANTS.USER) {
      query += `
          AND status = 'active'
        `;
    }
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "tag" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getDataByParentAndType(parentId, type, role) {
    let query = `
        SELECT *
        FROM tag
        WHERE parent_id IS NOT NULL
        AND parent_id = $1
        AND type = $2
      `;
    if (role === CONSTANTS.USER) {
      query += `
          AND status = 'active'
        `;
    }
    const result = await pool.query(query, [parentId, type]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async listQuestionsByLesson(lessonId) {
    const query = `
    SELECT 
      q.id AS question_id,
      q.title AS question_title,
      q.question_version AS question_version,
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
      q.parent_id = $1 AND q.status = 'active'
    ORDER BY 
      q.id, qo.id, qa.id;
    `;
    const result = await pool.query(query, [lessonId]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getLevelsWithStatus(topicId, userId) {
    const query = `
      SELECT
        t.id AS tag_id,
        t.title AS tag_title,
        t.type AS tag_type,
        t.parent_id AS parent_id,
        t.total_no_of_questions AS total_questions,
        t.tag_search_index AS tag_search_index,
        t.status AS status,
        COALESCE(ut.status, 'start') AS user_tag_status
      FROM
        tag t
      LEFT JOIN
        user_tag ut ON t.id = ut.tag_id AND ut.tag_type = 'level' AND ut.parent_id = $1 AND ut.user_id = $2
      INNER JOIN
        tag parent ON t.parent_id = parent.id AND parent.status = 'active'
      WHERE
        t.parent_id = $1
        AND t.total_no_of_questions > 0
    `;

    const result = await pool.query(query, [topicId, userId]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getLessonsByLevel(levelIds, userId) {
    const query = `
    SELECT
      t.id AS tag_id,
      t.title AS tag_title,
      t.type AS tag_type,
      t.parent_id AS parent_id,
      t.total_no_of_questions AS total_questions,
      t.tag_search_index AS tag_search_index,
      t.status AS status,
      t.lesson_version AS lesson_version,
      t.lesson_xp as lesson_xp,
      COALESCE(ut.status, 'start') AS user_tag_status
    FROM
      tag t
    LEFT JOIN
      user_tag ut ON t.id = ut.tag_id AND ut.tag_type = 'lesson' AND ut.user_id = $2
    WHERE
      t.parent_id = ANY($1::int[])
  `;
    const result = await pool.query(query, [levelIds, userId]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getLevelCount(topicId) {
    const query = `
    SELECT
      CAST(COUNT(*) AS INTEGER) AS level_count
    FROM
      tag t
    WHERE
      t.parent_id = $1;
  `;
    const result = await pool.query(query, [topicId]);
    const levelCount = result.rows[0].level_count;
    return levelCount;
  }

  static async getQuestionByQuestionId(question) {
    const query = `
    SELECT 
      q.id AS question_id,
      q.title AS question_title,
      q.question_version AS question_version,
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
      q.id = $1 AND q.format = $2
    ORDER BY 
      q.id, qo.id, qa.id;
    `;
    const result = await pool.query(query, [question.id, question.type]);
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
    const query = `UPDATE "tag" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async getTopicHierarchyAndCompletionDetails(topicId, userId) {
    const query = `
      SELECT 
        topic.id AS topic_id,
        topic.parent_id AS category_id,
        category.parent_id AS domain_id,
        topic.title AS topic_title,
        category.title AS category_title,
        domain.title AS domain_title,
        domain_tag.user_answer_count AS domain_answer_count,
        domain.total_no_of_questions AS domain_total_questions
      FROM 
        tag AS topic
      JOIN 
        user_tag AS topic_tag ON topic.id = topic_tag.tag_id AND topic_tag.user_id = $2
      JOIN 
        tag AS category ON topic.parent_id = category.id
      JOIN 
        user_tag AS category_tag ON category.id = category_tag.tag_id AND category_tag.user_id = $2
      JOIN 
        tag AS domain ON category.parent_id = domain.id
      JOIN 
        user_tag AS domain_tag ON domain.id = domain_tag.tag_id AND domain_tag.user_id = $2
      WHERE 
        topic.id = $1;
    `;

    const values = [topicId, userId];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async getCountByCreationTime(creationTime) {
    const query = `
    SELECT
      CAST(COUNT(*) AS INTEGER) AS current_count
    FROM
      tag t
    WHERE
      t.created_at = $1;
  `;
    const result = await pool.query(query, [creationTime]);
    const currentTagCount = result.rows[0].current_count;
    return currentTagCount;
  }

  static async create(params) {
    let keys = Object.keys(params);
    keys = keys.map((key) => `"${key}"`);
    const values = Object.values(params);
    const query = `INSERT INTO "tag" (${keys.join(', ')})
    VALUES (${keys.map((_, index) => `$${index + 1}`).join(', ')})
    RETURNING *;
  `;
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static generateListConsoleTagsQuery(params) {
    const { page, limit, type } = params;
    const { name, status, createdBy, fromDate, toDate } = params.filters;
    const offset = (page - 1) * limit;
    let baseQuery = 'SELECT * FROM tag';
    const whereClauses = [];

    if (Array.isArray(name) && name.length > 0) {
      const nameList = name.map((n) => `'${n}'`).join(', ');
      whereClauses.push(`title IN (${nameList})`);
    }
    if (Array.isArray(createdBy) && createdBy.length > 0) {
      const createdByList = createdBy.join(', ');
      whereClauses.push(`created_by IN (${createdByList})`);
    }
    if (Array.isArray(status) && status.length > 0) {
      const statusList = status.map((n) => `'${n}'`).join(', ');
      whereClauses.push(`status IN (${statusList})`);
    }
    if (type) whereClauses.push(`type = '${type}'`);
    if (type === CONSTANTS.CATEGORY) {
      if (
        Array.isArray(params.filters.domainId) &&
        params.filters.domainId.length > 0
      ) {
        const domainIdList = params.filters.domainId.join(', ');
        whereClauses.push(`parent_id IN (${domainIdList})`);
      }
    }
    if (type === CONSTANTS.TOPIC) {
      if (
        Array.isArray(params.filters.categoryId) &&
        params.filters.categoryId.length > 0
      ) {
        const categoryIdList = params.filters.categoryId.join(', ');
        whereClauses.push(`parent_id IN (${categoryIdList})`);
      }
    }
    if (fromDate && toDate)
      whereClauses.push(`created_at BETWEEN '${fromDate}' AND '${toDate}'`);
    else if (fromDate) whereClauses.push(`created_at >= '${fromDate}'`);
    else if (toDate) whereClauses.push(`created_at <= '${toDate}'`);

    let countQuery = 'SELECT COUNT(*) AS total_row_count FROM tag';
    if (whereClauses.length > 0) {
      baseQuery += ' WHERE ' + whereClauses.join(' AND '); // eslint-disable-line prefer-template
      countQuery += ' WHERE ' + whereClauses.join(' AND '); // eslint-disable-line prefer-template
    }

    const paginatedQuery = `${baseQuery} LIMIT ${limit} OFFSET ${offset};`;
    return { paginatedQuery, countQuery };
  }

  static async fetchByQuery(query) {
    const { paginatedQuery, countQuery } = query;
    const result = await pool.query(paginatedQuery);
    const count = await pool.query(countQuery);
    return {
      row_count: result.rowCount,
      total_row_count: count.rows[0].total_row_count * 1,
      rows: result.rows,
    };
  }

  static async getFirstAndLastEntry(params) {
    const query = `SELECT 
      MIN(created_at) AS earliest_created_at, 
      MAX(created_at) AS latest_created_at
      FROM "tag" WHERE type = '${params.type}'`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getDomainById(value) {
    const query = `SELECT * FROM "tag" WHERE "id" = $1 AND "type" = 'domain'`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getDomainByName(name) {
    const query = `SELECT * FROM "tag" WHERE "title" = $1 AND "type" = 'domain'`;
    const result = await pool.query(query, [name]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getCategoryByName(name) {
    const query = `SELECT * FROM "tag" WHERE "title" = $1 AND "type" = 'category'`;
    const result = await pool.query(query, [name]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getDropdownTitles(params) {
    const { page, limit, type } = params;
    const offset = (page - 1) * limit;
    const query = `SELECT id, title
      FROM "tag" WHERE type = '${type}' LIMIT ${limit} OFFSET ${offset}`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows;
  }

  static async getAllDropdownTitles(params) {
    const { type } = params;
    const query = `SELECT id, title
      FROM "tag" WHERE type = '${type}'`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows;
  }

  static async getCategoryById(value) {
    const query = `SELECT * FROM "tag" WHERE "id" = $1 AND "type" = 'category'`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getTopicByName(name) {
    const query = `SELECT * FROM "tag" WHERE "title" = $1 AND "type" = 'topic'`;
    const result = await pool.query(query, [name]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getTopicsByParentId(value) {
    const query = `SELECT * FROM "tag" WHERE "parent_id" = $1 AND "type" = 'topic'`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getTopicById(value) {
    const query = `SELECT * FROM "tag" WHERE "id" = $1 AND "type" = 'topic'`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static generateListQuestionsQuery(params) {
    const { page, limit, filters } = params;
    const { name, status, fromDate, toDate, topicId, type } = filters;
    const offset = (page - 1) * limit;
    let baseQuery = `
      SELECT 
          q.id AS question_id,
          q.title AS question_title,
          q.format,
          q.created_by,
          q.created_at,
          q.status,
          t.id AS topic_id,
          t.title AS topic_title,
          u.first_name AS first_name,
          u.last_name AS last_name,
          u.email AS created_by_email,
          u.id AS user_id
      FROM 
          tag q
      INNER JOIN 
          tag t ON q.question_topic_id = t.id
      LEFT JOIN 
          "user" u ON q.created_by = u.id    
    `;
    const whereClauses = ["q.type = 'question'"];

    if (Array.isArray(name) && name.length > 0) {
      const nameConditions = name.map((n) => `q.title ILIKE '%${n}%'`);
      whereClauses.push(`(${nameConditions.join(' OR ')})`);
    }
    if (Array.isArray(status) && status.length > 0) {
      const statusList = status.map((n) => `'${n}'`).join(', ');
      whereClauses.push(`q.status IN (${statusList})`);
    }
    if (Array.isArray(type) && type.length > 0) {
      const typeList = type.map((n) => `'${n}'`).join(', ');
      whereClauses.push(`q.format IN (${typeList})`);
    }
    if (topicId && Array.isArray(topicId) && topicId.length > 0) {
      const topicIdList = topicId.join(', ');
      whereClauses.push(`q.question_topic_id IN (${topicIdList})`);
    }
    if (fromDate && toDate) {
      whereClauses.push(
        `DATE(q.created_at) BETWEEN DATE('${fromDate}') AND DATE('${toDate}')`,
      );
    } else if (fromDate) {
      whereClauses.push(`DATE(q.created_at) >= DATE('${fromDate}')`);
    } else if (toDate) {
      whereClauses.push(`DATE(q.created_at) <= DATE('${toDate}')`);
    }

    let countQuery =
      'SELECT COUNT(*) AS total_row_count FROM tag q INNER JOIN tag t ON q.question_topic_id = t.id';
    if (whereClauses.length > 0) {
      baseQuery += ' WHERE ' + whereClauses.join(' AND '); // eslint-disable-line prefer-template
      countQuery += ' WHERE ' + whereClauses.join(' AND '); // eslint-disable-line prefer-template
    }

    const paginatedQuery = `${baseQuery} ORDER BY q.id LIMIT ${limit} OFFSET ${offset};`;
    return { paginatedQuery, countQuery };
  }

  static async getQuestionById(value) {
    const query = `
    SELECT 
        q.id AS question_id,
        q.title AS question_title,
        q.parent_id AS lesson_id,
        q.format,
        q.status,
        q.icon,
        qm.question_type,
        qm.hint,
        qm.rational,
        qm.question_version,
        qm.question_code,
        topic.id AS topic_id,
        topic.title AS topic_name,
        category.id AS category_id,
        category.title AS category_name,
        domain.id AS domain_id,
        domain.title AS domain_name
    FROM 
        tag q
    LEFT JOIN 
        question_metadata qm ON q.id = qm.question_id
    LEFT JOIN 
        tag topic ON q.question_topic_id = topic.id
    LEFT JOIN 
        tag category ON topic.parent_id = category.id
    LEFT JOIN 
        tag domain ON category.parent_id = domain.id
    WHERE 
        q.id = $1 AND q.type = 'question';
  `;

    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getQuestionByName(name) {
    const query = `SELECT * FROM "tag" WHERE "title" = $1 AND "type" = 'question'`;
    const result = await pool.query(query, [name]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getLastLevelByTopicId(topicId) {
    const query = ` 
      SELECT 
        id AS id,
        title AS title
      FROM 
        tag
      WHERE 
        type = 'level' AND
        parent_id = $1
      ORDER BY 
        title DESC
      LIMIT 1;
    `;

    const result = await pool.query(query, [topicId]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getLessonByLevelId(levelId) {
    const query = ` 
    SELECT * FROM tag
    WHERE 
      type = 'lesson' AND
      parent_id = $1 AND
      lesson_version = 'new'
    ORDER BY 
        title DESC`;
    const result = await pool.query(query, [levelId]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async updateQuestionCount(tagId) {
    const query = `
    WITH RECURSIVE hierarchy AS (
      SELECT 
        t.id, 
        t.parent_id
      FROM 
        tag t
      WHERE 
        t.id = $1
      UNION ALL
      SELECT 
        t.id, 
        t.parent_id
      FROM 
        tag t
      INNER JOIN 
        hierarchy h 
      ON 
        t.id = h.parent_id
    )
    UPDATE tag t
    SET total_no_of_questions = total_no_of_questions + 1
    FROM hierarchy h
    WHERE t.id = h.id
    RETURNING t.*;
  `;
    const values = [tagId];
    const result = await pool.query(query, values);
    return result.rows;
  }

  static async updateLessonXP(tagId) {
    const query = `
    UPDATE tag
    SET lesson_xp = lesson_xp + 20
    WHERE id = $1 AND type = 'lesson';
    `;
    const result = await pool.query(query, [tagId]);
    return result.rows;
  }

  static async decreaseQuestionCount(tagId) {
    const query = `
    WITH RECURSIVE hierarchy AS (
      SELECT 
        t.id, 
        t.parent_id
      FROM 
        tag t
      WHERE 
        t.id = $1
      UNION ALL
      SELECT 
        t.id, 
        t.parent_id
      FROM 
        tag t
      INNER JOIN 
        hierarchy h 
      ON 
        t.id = h.parent_id
    )
    UPDATE tag t
    SET total_no_of_questions = total_no_of_questions - 1
    FROM hierarchy h
    WHERE t.id = h.id
    RETURNING t.*;
  `;
    const values = [tagId];
    const result = await pool.query(query, values);
    return result.rows;
  }

  static async decreaseLessonXP(tagId) {
    const query = `
    UPDATE tag
    SET lesson_xp = lesson_xp - 20
    WHERE id = $1 AND type = 'lesson';
    `;
    const result = await pool.query(query, [tagId]);
    return result.rows;
  }

  static async getNameById(id) {
    const query = `SELECT title FROM "tag" WHERE id = ${id}`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0].title;
  }

  static async getTopicAncestors(categoryId) {
    const query = `
      SELECT
        c.id AS category_id,
        c.title AS category_title,
        d.id AS domain_id,
        d.title AS domain_title
      FROM
        "tag" c
      LEFT JOIN
        "tag" d ON c.parent_id = d.id AND d.type = 'domain'
      WHERE
        c.id = $1 AND c.type = 'category';
      ;
    `;
    const result = await pool.query(query, [categoryId]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async generateQuestionStatisticsQueryWithCategory(params) {
    const { page, limit, name, categoryId, sortBy, sortByTime } = params;
    const offset = (page - 1) * limit;

    let workingNeedImprovements = `
  WITH RECURSIVE hierarchy AS ( SELECT id, title, type, parent_id FROM tag WHERE id = ANY(ARRAY[${categoryId}]) UNION ALL  SELECT t.id, t.title, t.type, t.parent_id FROM tag t INNER JOIN hierarchy h ON t.parent_id = h.id
  )    
  SELECT
  q.id,
  q.title,
  parent_tag.title AS category,
  qrs.total_attempts,
  qrs.correct_attempts,
  qrs.incorrect_attempts,
  
  COALESCE(ors1.option_selected_count, 0) AS option_1_count,
  COALESCE(ors2.option_selected_count, 0) AS option_2_count,
  COALESCE(ors3.option_selected_count, 0) AS option_3_count,
  COALESCE(ors4.option_selected_count, 0) AS option_4_count,
  
  COALESCE(uqb.report_count, 0) AS report_count,
  COALESCE(uqt.total_time_spent, 0) AS total_time_spent
  FROM

  tag q
  INNER JOIN question_response_summary qrs ON q.id = qrs.question_id

  LEFT JOIN hierarchy h ON q.id = h.id
  LEFT JOIN (
      SELECT
          question_id,
          SUM(option_selected_count) AS total_option_selected_count
      FROM option_response_summary
      GROUP BY question_id
  ) ors_total ON q.id = ors_total.question_id
  LEFT JOIN option_response_summary ors1 ON q.id = ors1.question_id AND ors1.id = (
      SELECT id
      FROM option_response_summary
      WHERE question_id = q.id
      LIMIT 1
  )
  LEFT JOIN option_response_summary ors2 ON q.id = ors2.question_id AND ors2.id = (
      SELECT id
      FROM option_response_summary
      WHERE question_id = q.id
      OFFSET 1
      LIMIT 1
  )
  LEFT JOIN option_response_summary ors3 ON q.id = ors3.question_id AND ors3.id = (
      SELECT id
      FROM option_response_summary
      WHERE question_id = q.id
      OFFSET 2
      LIMIT 1
  )
  LEFT JOIN option_response_summary ors4 ON q.id = ors4.question_id AND ors4.id = (
      SELECT id
      FROM option_response_summary
      WHERE question_id = q.id
      OFFSET 3
      LIMIT 1
  )
  LEFT JOIN (
      SELECT
          question_id,
          SUM(report_count) AS report_count
      FROM user_questions_backlog

      GROUP BY question_id
  ) uqb ON q.id = uqb.question_id
  LEFT JOIN (

      SELECT
          question_id,
          SUM(total_time_spent) AS total_time_spent,
          COUNT(*) AS total_entries
      FROM user_question_timeline
      GROUP BY question_id
  ) uqt ON q.id = uqt.question_id
   LEFT JOIN tag parent_tag ON q.parent_id = parent_tag.id
  WHERE h.type = 'question'
  `;

    let query = `
  WITH category_hierarchy AS (
    SELECT t1.id AS question_id,
      t6.title AS categoryTitle
    FROM tag t1
    JOIN tag t2 ON t1.parent_id = t2.id
    JOIN tag t3 ON t2.parent_id = t3.id
    JOIN tag t4 ON t3.parent_id = t4.id
    JOIN tag t5 ON t4.parent_id = t5.id
    JOIN tag t6 ON t5.parent_id = t6.id
    WHERE t1.type = 'question'
  )
  SELECT qrs.id,
    q.title,
    ch.categoryTitle,
    qrs.correct_attempts,
    CASE WHEN qrs.total_attempts > 0 THEN (qrs.correct_attempts * 100.0 / qrs.total_attempts) ELSE 0 END AS correct_attempts_percentage,
    qrs.incorrect_attempts,
    CASE WHEN qrs.total_attempts > 0 THEN (qrs.incorrect_attempts * 100.0 / qrs.total_attempts) ELSE 0 END AS incorrect_attempts_percentage,
    COALESCE(o1.option_selected_count, 0) AS option_1_count,
    CASE WHEN o1_total.total_option_count > 0 THEN (COALESCE(o1.option_selected_count, 0) * 100.0 / o1_total.total_option_count) ELSE 0 END AS option_1_percentage,
    COALESCE(o2.option_selected_count, 0) AS option_2_count,
    CASE WHEN o2_total.total_option_count > 0 THEN (COALESCE(o2.option_selected_count, 0) * 100.0 / o2_total.total_option_count) ELSE 0 END AS option_2_percentage,
    COALESCE(o3.option_selected_count, 0) AS option_3_count,
    CASE WHEN o3_total.total_option_count > 0 THEN (COALESCE(o3.option_selected_count, 0) * 100.0 / o3_total.total_option_count) ELSE 0 END AS option_3_percentage,
    COALESCE(o4.option_selected_count, 0) AS option_4_count,
    CASE WHEN o4_total.total_option_count > 0 THEN (COALESCE(o4.option_selected_count, 0) * 100.0 / o4_total.total_option_count) ELSE 0 END AS option_4_percentage,
    COALESCE(ub.report_count_sum, 0) AS report_count,
    COALESCE(ut.total_time_spent_sum, 0) AS total_time_spent,
    CASE WHEN ut.row_count > 0 THEN (ut.total_time_spent_sum / ut.row_count) ELSE 0 END AS average_time_spent
  FROM question_response_summary qrs
  JOIN tag q ON q.id = qrs.question_id
  JOIN category_hierarchy ch ON qrs.question_id = ch.question_id
  LEFT JOIN (SELECT question_id, SUM(report_count) AS report_count_sum
  FROM user_questions_backlog GROUP BY question_id) ub ON qrs.question_id = ub.question_id
  LEFT JOIN (SELECT question_id, SUM(total_time_spent) AS total_time_spent_sum, COUNT(*) AS row_count
  FROM user_question_timeline
  GROUP BY question_id
  ) ut ON qrs.question_id = ut.question_id
  LEFT JOIN question_option qo1 ON qrs.question_id = qo1.question_id AND qo1.id = 1
  LEFT JOIN question_option qo2 ON qrs.question_id = qo2.question_id AND qo2.id = 2
  LEFT JOIN question_option qo3 ON qrs.question_id = qo3.question_id AND qo3.id = 3
  LEFT JOIN question_option qo4 ON qrs.question_id = qo4.question_id AND qo4.id = 4
  LEFT JOIN (
  SELECT question_id, SUM(option_selected_count) AS total_option_count
  FROM option_response_summary
  GROUP BY question_id
  ) o1_total ON qrs.question_id = o1_total.question_id
  LEFT JOIN (
  SELECT question_id, SUM(option_selected_count) AS total_option_count
  FROM option_response_summary
  GROUP BY question_id
  ) o2_total ON qrs.question_id = o2_total.question_id
  LEFT JOIN (
  SELECT question_id, SUM(option_selected_count) AS total_option_count
  FROM option_response_summary
  GROUP BY question_id
  ) o3_total ON qrs.question_id = o3_total.question_id
  LEFT JOIN (
  SELECT question_id, SUM(option_selected_count) AS total_option_count
  FROM option_response_summary
  GROUP BY question_id
  ) o4_total ON qrs.question_id = o4_total.question_id
  LEFT JOIN option_response_summary o1 ON qrs.question_id = o1.question_id AND o1.option_id = 1
  LEFT JOIN option_response_summary o2 ON qrs.question_id = o2.question_id AND o2.option_id = 2
  LEFT JOIN option_response_summary o3 ON qrs.question_id = o3.question_id AND o3.option_id = 3
  LEFT JOIN option_response_summary o4 ON qrs.question_id = o4.question_id AND o4.option_id = 4
  WHERE (q.title ILIKE '%${name}%' OR ${name} IS NULL)
  AND (ch.category_id = ANY(ARRAY[${categoryId}]) OR ${categoryId} IS NULL)
  ORDER BY
    CASE
      WHEN ${sortBy} = 'maximum_correct_answers' THEN qrs.correct_attempts
      WHEN ${sortBy} = 'maximum_incorrect_answers' THEN qrs.incorrect_attempts
      WHEN ${sortBy} = 'minimum_correct_answers' THEN qrs.correct_attempts
      WHEN ${sortBy} = 'minimum_incorrect_answers' THEN qrs.incorrect_attempts
    END DESC,
    CASE
      WHEN ${sortByTime} = 'maximum' THEN ut.total_time_spent_sum
      WHEN ${sortByTime} = 'minimum' THEN ut.total_time_spent_sum
    END ASC
  LIMIT ${limit} OFFSET ${offset};
  `;

    // if (name) {
    //   query += ` AND (q.title ILIKE '%${name}%')`;
    // }
    // query += `LIMIT ${limit} OFFSET ${offset};`;
    const result = await pool.query(query);
    return result.rows;
  }

  static async getCategoriesForDropdown(params) {
    const { page, limit } = params;
    // const offset = (page - 1) * limit;
    // const query = `SELECT id, title FROM "tag" WHERE "type" = 'category' LIMIT ${limit} OFFSET ${offset}`;
    const query = `SELECT id, title FROM "tag" WHERE "type" = 'category'`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return [];
    return result.rows;
  }
}

module.exports = { TagDal };

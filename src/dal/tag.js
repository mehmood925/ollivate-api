const { DateTime } = require('luxon');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');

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

  static async getTagAndTagTagRel(id) {
    const query = `SELECT t.*, ttr.tag_search_index FROM "tag" t
    INNER JOIN tag_tag_rel ttr on (t.id = ttr.tag_id) 
    WHERE t.id = $1`;
    const result = await pool.query(query, [id]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getDataByParentAndType(parentId, type, role) {
    let query = `
        SELECT *
        FROM tag t INNER JOIN tag_tag_rel ttr on t.id = ttr.tag_id
        WHERE ttr.parent_id IS NOT NULL
        AND ttr.parent_id = $1
        AND t.type = $2
      `;
    if (role === CONSTANTS.USER) {
      query += `
          AND t.status = 'active'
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
      q.version AS question_version,
      q.format as question_type,
      q.title as statement,
      q.linked_xp as xp_linked,
      q.images_url as image_url,
      q.status as metadata_status,
      q.hint,
      q.rationale as rational,
      qo.id AS option_id,
      qo.option AS option_text,

      -- Conditional return for answer_option_text and answer_option_id
      CASE
          WHEN qo.option_status = 'correct' THEN qo.option
          ELSE NULL
      END AS answer_option_text,
      
      CASE
          WHEN qo.option_status = 'correct' THEN qo.id
          ELSE NULL
      END AS answer_option_id
    FROM 
      tag q 
      INNER JOIN tag_tag_rel ttr on q.id = ttr.tag_id 
      INNER JOIN question_option qo ON q.id = qo.question_id
    WHERE 
      ttr.parent_id = $1 AND q.status = 'active'
    ORDER BY 
      q.id, qo.id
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

  static async updateTagRelById(id, array) {
    let columns = '';
    array.forEach((element) => {
      if (typeof element.value !== 'string')
        columns += `"${element.column}" = ${element.value},`;
      else columns += `"${element.column}" = '${element.value}',`;
    });
    columns = columns.slice(0, -1);
    const query = `UPDATE "tag_tag_rel" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async updateTagTagRelByTagId(tagId, array) {
    let columns = '';
    array.forEach((element) => {
      if (typeof element.value !== 'string')
        columns += `"${element.column}" = ${element.value},`;
      else columns += `"${element.column}" = '${element.value}',`;
    });
    columns += `"updated_at" = '${DateTime.now().toFormat(
      'yyyy-MM-dd HH:mm:ss.SSS',
    )}'`;
    const query = `UPDATE "tag_tag_rel" SET ${columns} WHERE tag_id = ${tagId}`;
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
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "tag" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async createTagTagRel(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "tag_tag_rel" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static consoleDomainsQueryFilteration(params) {
    const { type } = params;
    const { name, status, createdBy } = params.filters;
    let whereClauses = [];
    if (Array.isArray(name) && name.length > 0) {
      const nameList = name.map((n) => `'${n}'`).join(', ');
      whereClauses.push(`t.title IN (${nameList})`);
    }
    if (Array.isArray(createdBy) && createdBy.length > 0) {
      const createdByList = createdBy.join(', ');
      whereClauses.push(`t.created_by IN (${createdByList})`);
    }
    if (Array.isArray(status) && status.length > 0) {
      const statusList = status.map((n) => `'${n}'`).join(', ');
      whereClauses.push(`t.status IN (${statusList})`);
    }
    if (type) {
      whereClauses.push(`t.type = '${type}'`);
    }
    if (type === CONSTANTS.CATEGORY) {
      if (
        Array.isArray(params.filters.domainId) &&
        params.filters.domainId.length > 0
      ) {
        const domainIdList = params.filters.domainId.join(', ');
        whereClauses.push(`ttr.parent_id IN (${domainIdList})`);
      }
    }
    if (type === CONSTANTS.TOPIC) {
      if (
        Array.isArray(params.filters.categoryId) &&
        params.filters.categoryId.length > 0
      ) {
        const categoryIdList = params.filters.categoryId.join(', ');
        whereClauses.push(`ttr.parent_id IN (${categoryIdList})`);
      }
    }
    return whereClauses;
  }

  static generateListConsoleDomainsQuery(params) {
    const { page, limit } = params;
    const { fromDate, toDate } = params.filters;
    const offset = (page - 1) * limit;
    let baseQuery = `SELECT t.id, t.title, t.status, t.icon, ttr.parent_id, t.created_by, t.created_at FROM tag t 
    inner join tag_tag_rel ttr on (t.id = ttr.tag_id) `;
    let whereClauses = this.consoleTagQueryFilteration(params);

    if (fromDate && toDate)
      whereClauses.push(`t.created_at BETWEEN '${fromDate}' AND '${toDate}'`);
    else if (fromDate) whereClauses.push(`t.created_at >= '${fromDate}'`);
    else if (toDate) whereClauses.push(`t.created_at <= '${toDate}'`);

    if (whereClauses.length > 0) {
      baseQuery += ' WHERE ' + whereClauses.join(' AND ');
    }
    let countQuery = `SELECT COUNT(*) AS total_row_count FROM (${baseQuery}) AS subquery `;

    const paginatedQuery = `${baseQuery} LIMIT ${limit} OFFSET ${offset};`;
    return {
      paginatedQuery,
      countQuery,
    };
  }

  static consoleTagQueryFilteration(params) {
    const { type } = params;
    const { name, status, createdBy } = params.filters;
    let whereClauses = [];
    if (Array.isArray(name) && name.length > 0) {
      const nameList = name.map((n) => `'${n}'`).join(', ');
      whereClauses.push(`t.title IN (${nameList})`);
    }
    if (Array.isArray(createdBy) && createdBy.length > 0) {
      const createdByList = createdBy.join(', ');
      whereClauses.push(`t.created_by IN (${createdByList})`);
    }
    if (Array.isArray(status) && status.length > 0) {
      const statusList = status.map((n) => `'${n}'`).join(', ');
      whereClauses.push(`t.status IN (${statusList})`);
    }
    if (type) {
      whereClauses.push(`t.type = '${type}'`);
    }
    if (
      Array.isArray(params.filters.domainId) &&
      params.filters.domainId.length > 0
    ) {
      const domainIdList = params.filters.domainId.join(', ');
      whereClauses.push(`ttr.parent_id IN (${domainIdList})`);
    }

    return whereClauses;
  }

  static generateListConsoleTagsQuery(params) {
    const { page, limit } = params;
    const { fromDate, toDate } = params.filters;
    const offset = (page - 1) * limit;
    let baseQuery = `SELECT t.id, t.title, t.type, t.status, t.icon, t.created_by,
       t.created_at, ttr.tag_search_index, ttr.tag_search_index_id, 
       ttr.parent_id FROM tag t INNER JOIN tag_tag_rel ttr on t.id = ttr.tag_id`;
    let whereClauses = this.consoleTagQueryFilteration(params);

    if (fromDate && toDate)
      whereClauses.push(`t.created_at BETWEEN '${fromDate}' AND '${toDate}'`);
    else if (fromDate) whereClauses.push(`t.created_at >= '${fromDate}'`);
    else if (toDate) whereClauses.push(`t.created_at <= '${toDate}'`);

    if (whereClauses.length > 0) {
      baseQuery += ' WHERE ' + whereClauses.join(' AND ');
    }
    let countQuery = `SELECT COUNT(*) AS total_row_count 
    FROM (${baseQuery}) AS subquery `;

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

  static async getTagByNameParentIdAndType(params) {
    const { title, parentId, type } = params;
    if (!parentId) {
      const query = `SELECT * FROM "tag" WHERE "title" = $1 AND "type" = $2 AND parent_id IS NULL`;
      const result = await pool.query(query, [title, type]);
      if (result.rows.length === 0) return null;
      return result.rows[0];
    } else {
      const query = `SELECT * FROM "tag" WHERE "title" = $1 AND "type" = $2 AND parent_id = $3`;
      const result = await pool.query(query, [title, type, parentId]);
      if (result.rows.length === 0) return null;
      return result.rows[0];
    }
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
    const query = `SELECT * FROM tag t INNER JOIN tag_tag_rel ttr on t.id = ttr.tag_id WHERE t.id = $1 AND t.type = 'category'`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getTopicByName(name) {
    const query = `SELECT * FROM tag t INNER JOIN tag_tag_rel ttr on t.id = ttr.tag_id WHERE t.title = $1 AND t.type = 'topic'`;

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
    const query = `SELECT * FROM tag t INNER JOIN tag_tag_rel ttr on t.id = ttr.tag_id WHERE t.id = $1 AND t.type = 'topic'`;

    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static generateListQuestionsQuery(params) {
    const { page, limit, filters } = params;
    const { name, status, fromDate, toDate, topicId, type } = filters;
    const offset = (page - 1) * limit;
    let baseQuery = `
    select 
      q.id AS question_id, 
      q.title AS question_title, 
      q.format, 
      q.created_by, 
      q.created_at, 
      q.status, 
      t.id AS topic_id, 
      t.title AS topic_title  
      from tag q 
      inner join  
      tag_tag_rel ttr on (q.id = ttr.tag_id) 
      inner join 
      tag t ON split_part(ttr.tag_search_index, '-', 3)  = t.title 
      AND t.type = 'topic'
      AND q.type = 'question' 
      left join "user" u on (q.created_by = u.id) 
    `;
    const whereClauses = [];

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
      whereClauses.push(`t.id IN (${topicIdList})`);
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

    if (whereClauses.length > 0) {
      baseQuery += ' WHERE ' + whereClauses.join(' AND '); // eslint-disable-line prefer-template
    }

    let countQuery = `SELECT COUNT(*) AS total_row_count 
    FROM (${baseQuery}) AS subquery `;

    const paginatedQuery = `${baseQuery} ORDER BY q.id LIMIT ${limit} OFFSET ${offset};`;
    return {
      paginatedQuery,
      countQuery,
    };
  }

  static async getQuestionById(qId, topicId) {
    const query = `
    SELECT 
        t.id AS question_id,
        t.title AS question_title,
        ttr.parent_id AS lesson_id,
        t.format,
        t.status,
        t.icon,
        t.type,
        t.hint,
        t.rationale as rational,
        t.version,
        t.code,
        topic.id AS topic_id,
        topic.title AS topic_name,
        category.id AS category_id,
        category.title AS category_name,
        domain.id AS domain_id,
        domain.title AS domain_name
    FROM 
      tag t
    INNER JOIN 
      tag_tag_rel ttr on (t.id = ttr.tag_id)
    INNER JOIN 
      tag topic ON topic.id = $2
    INNER JOIN 
      tag_tag_rel topic_ttr on (topic.id = topic_ttr.tag_id)
    INNER JOIN 
        tag category ON topic_ttr.parent_id = category.id
    INNER JOIN 
      tag_tag_rel category_ttr on (category.id = category_ttr.tag_id)
    INNER JOIN 
        tag domain ON category_ttr.parent_id = domain.id
    WHERE 
        t.id = $1 AND t.type = 'question';
  `;

    const result = await pool.query(query, [qId, topicId]);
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
        t.id AS id,
        t.title AS title 
      FROM 
        tag t 
      INNER JOIN tag_tag_rel ttr 
      on (t.id = ttr.tag_id)
      WHERE 
        t.type = 'level' AND
        ttr.parent_id = $1
      ORDER BY 
        t.title DESC
      LIMIT 1;
    `;

    const result = await pool.query(query, [topicId]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getLessonByLevelId(levelId) {
    const query = ` 
    SELECT * FROM tag t 
    inner join tag_tag_rel ttr 
    on (t.id = ttr.tag_id)
    WHERE 
      t.type = 'lesson' AND
      ttr.parent_id = $1 AND
      t.version = 'new'
    ORDER BY 
        t.title DESC`;
    const result = await pool.query(query, [levelId]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async updateQuestionCount(tagId) {
    const query = `
    WITH RECURSIVE hierarchy AS (
      SELECT 
        t.id, 
        ttr.parent_id
      FROM 
        tag t 
        inner join tag_tag_rel ttr on (t.id = ttr.tag_id)
      WHERE 
        t.id = $1
      UNION ALL

      SELECT 
        t.id, 
        ttr.parent_id
      FROM 
        tag t
      inner join tag_tag_rel ttr on (t.id = ttr.tag_id)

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
    SET linked_xp = linked_xp + 20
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
        ttr.parent_id
      FROM 
        tag t
      INNER JOIN tag_tag_rel ttr 
        ON (t.id = ttr.tag_id)
      WHERE 
        t.id = $1

      UNION ALL

      SELECT 
        t.id, 
        ttr.parent_id
      FROM 
        tag t
      INNER JOIN tag_tag_rel ttr 
        ON (t.id = ttr.tag_id)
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
    SET linked_xp = linked_xp - 20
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

  // static async prepareQuestionStatisticsDashboardData() {
  //   const query = `
  //     WITH RECURSIVE CategoryHierarchy AS (
  //     SELECT
  //       t.id,
  //       t.title,
  //       t.parent_id,
  //       t.type,
  //       CAST(t.id AS INTEGER) AS path,
  //       t.title AS category_title
  //     FROM tag t
  //     WHERE t.type = 'category'

  //     UNION ALL

  //     SELECT
  //       t.id,
  //       t.title,
  //       t.parent_id,
  //       t.type,
  //       ch.path AS path,
  //       ch.category_title
  //     FROM tag t
  //     INNER JOIN CategoryHierarchy ch ON t.parent_id = ch.id
  //     )

  //     SELECT
  //       t.id,
  //       t.title,
  //       t.parent_id,
  //       ch.category_title,
  //       ch.path,
  //       qrs.total_attempts,
  //       qrs.correct_attempts,
  //       qrs.incorrect_attempts,
  //       qo1.option AS option_1_title,
  //       COALESCE(qo1.option_selected_count, 0) AS option_1_count,
  //       qo2.option AS option_2_title,
  //       COALESCE(qo2.option_selected_count, 0) AS option_2_count,
  //       qo3.option AS option_3_title,
  //       COALESCE(qo3.option_selected_count, 0) AS option_3_count,
  //       qo4.option AS option_4_title,
  //       COALESCE(qo4.option_selected_count, 0) AS option_4_count,
  //       COALESCE(uqb.report_count, 0) AS report_count,
  //       COALESCE(qrs.hint_count, 0) AS hint_count,
  //       COALESCE(qrs.time_spent, 0) AS total_time_spent
  //     FROM question_response_summary qrs
  //     INNER JOIN tag t ON qrs.question_id = t.id
  //     LEFT JOIN question_option qo1 ON qrs.question_id = qo1.question_id AND qo1.id = (
  //     SELECT qo.id FROM question_option qo WHERE qo.question_id = qrs.question_id ORDER BY qo.id LIMIT 1 OFFSET 0
  //     )
  //     LEFT JOIN question_option qo2 ON qrs.question_id = qo2.question_id AND qo2.id = (
  //     SELECT qo.id FROM question_option qo WHERE qo.question_id = qrs.question_id ORDER BY qo.id LIMIT 1 OFFSET 1)
  //     LEFT JOIN question_option qo3 ON qrs.question_id = qo3.question_id AND qo3.id = (
  //     SELECT qo.id FROM question_option qo WHERE qo.question_id = qrs.question_id ORDER BY qo.id LIMIT 1 OFFSET 2)
  //     LEFT JOIN question_option qo4 ON qrs.question_id = qo4.question_id AND qo4.id = (
  //     SELECT qo.id FROM question_option qo WHERE qo.question_id = qrs.question_id ORDER BY qo.id LIMIT 1 OFFSET 3)
  //     LEFT JOIN (
  //     SELECT
  //       question_id,
  //       SUM(report_count) AS report_count
  //     FROM user_questions_backlog
  //     GROUP BY question_id
  //     ) uqb ON qrs.question_id = uqb.question_id
  //     LEFT JOIN (
  //     SELECT
  //       question_id,
  //       SUM(total_time_spent) AS total_time_spent,
  //       COUNT(*) AS total_entries
  //     FROM user_question_timeline
  //     GROUP BY question_id
  //     ) uqt ON qrs.question_id = uqt.question_id
  //     LEFT JOIN CategoryHierarchy ch ON t.parent_id = ch.id
  //     WHERE t.type = 'question'
  //     `;

  //   const result = await pool.query(query);
  //   return result.rows;
  // }

  static async prepareQuestionStatisticsDashboardData() {
    let query = `
      SELECT 
        t.id,
        t.title,
        SPLIT_PART(ttr.tag_search_index, '-', 2) AS category_title,
        SPLIT_PART(ttr.tag_search_index_id, '-', 2)::integer AS category_id,
        t.correct_attempts,
        COALESCE((t.correct_attempts * 100 / NULLIF(t.total_attempts, 0)), 0) AS correct_attempts_percentage,
        t.incorrect_attempts,
        COALESCE((t.incorrect_attempts * 100 / NULLIF(t.total_attempts, 0)), 0) AS incorrect_attempts_percentage,
        t.report_count,
        COALESCE((t.time_spent / NULLIF(t.total_attempts, 0))::integer, 0) AS avg_time_spent,
        COALESCE((t.hint_count * 100 / NULLIF(t.total_attempts, 0)), 0) AS hint_percentage,
        
        qo1.option AS option_1_title,
        COALESCE((qo1.option_selected_count * 100 / NULLIF(t.total_attempts, 0)), 0) AS option_1_percentage,
        qo2.option AS option_2_title,
        COALESCE((qo2.option_selected_count * 100 / NULLIF(t.total_attempts, 0)), 0) AS option_2_percentage,
        qo3.option AS option_3_title,
        COALESCE((qo3.option_selected_count * 100 / NULLIF(t.total_attempts, 0)), 0) AS option_3_percentage,
        qo4.option AS option_4_title,
        COALESCE((qo4.option_selected_count * 100 / NULLIF(t.total_attempts, 0)), 0) AS option_4_percentage

        FROM tag t
        
        INNER JOIN tag_tag_rel ttr on t.id = ttr.tag_id
        
        LEFT JOIN question_option qo1 ON t.id = qo1.question_id AND qo1.id = (
          SELECT qo.id FROM question_option qo WHERE qo.question_id = t.id ORDER BY qo.id LIMIT 1 OFFSET 0)
        LEFT JOIN question_option qo2 ON t.id = qo2.question_id AND qo2.id = (
          SELECT qo.id FROM question_option qo WHERE qo.question_id = t.id ORDER BY qo.id LIMIT 1 OFFSET 1)
        LEFT JOIN question_option qo3 ON t.id = qo3.question_id AND qo3.id = (
          SELECT qo.id FROM question_option qo WHERE qo.question_id = t.id ORDER BY qo.id LIMIT 1 OFFSET 2)
        LEFT JOIN question_option qo4 ON t.id = qo4.question_id AND qo4.id = (
          SELECT qo.id FROM question_option qo WHERE qo.question_id = t.id ORDER BY qo.id LIMIT 1 OFFSET 3)

        WHERE t.type = 'question'
      `;

    const result = await pool.query(query);
    return result.rows;
  }

  static async getCategoriesForDropdown() {
    const query = `SELECT id, title FROM "tag" WHERE "type" = 'category'`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getDomains() {
    const query = `
      SELECT t.id, t.title, t.type, ttr.parent_id, t.total_no_of_questions, 
      t.abbreviation, t.icon, 0 AS progress  
      FROM "tag" t 
      inner join "tag_tag_rel" ttr 
      on (t.id = ttr.tag_id) 
      WHERE t.type = 'domain'
      AND t.status = 'active' 
      ORDER BY 
      t.id ASC;
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async getDomainByIdForMapscreen(domainId) {
    const query = `
      SELECT t.id, t.title, t.type, ttr.parent_id, t.total_no_of_questions, 
      t.abbreviation, t.icon, 0 AS progress 
      FROM "tag" t inner join "tag_tag_rel" ttr 
      on (t.id = ttr.tag_id) 
      WHERE t.type = 'domain'
      AND t.status = 'active'
      AND t.id = ${domainId} 
      ORDER BY 
      t.id ASC;
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async getTagByParentId(id) {
    const query = `
      SELECT id, title, type, parent_id, total_no_of_questions, abbreviation, icon, 0 AS progress
      FROM "tag"
      WHERE parent_id = ${id}
      AND status = 'active'
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async fetchByNameAndType(params) {
    const { client, title, type } = params;
    const query = `SELECT id, title FROM "tag" WHERE title = '${title}' AND type = '${type}'`;
    const response = await client.query(query);
    return response.rows[0];
  }

  static async fetchByTypeAndPath(params) {
    const { client, tag_search_index, type } = params;
    const query = `SELECT tag.id, total_no_of_questions, tag.direct_children FROM "tag_tag_rel"  inner join "tag" on (tag_tag_rel.tag_id = tag.id) WHERE tag_tag_rel.tag_search_index = '${tag_search_index}' AND tag_tag_rel.type = '${type}'`;
    const response = await client.query(query);
    return response.rows[0];
  }

  static async fetchByQuestionCode(params) {
    const { client, code } = params;
    const query = `SELECT id, title FROM "tag" WHERE question_code = '${code}'`;
    const response = await client.query(query);
    return response.rows[0];
  }

  static async insertDomain(params) {
    const {
      title,
      // tag_search_index,
      type,
      questionCount,
      icon,
      status,
      createdAt,
      updatedAt,
      linkedXp,
    } = params;
    const res = await params.client.query(
      `INSERT INTO "tag" (title, icon, type, total_no_of_questions, status, created_at, updated_at, linked_xp) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        title,
        icon,
        type,
        questionCount,
        status,
        createdAt,
        updatedAt,
        linkedXp,
      ],
    );
    return res.rows[0].id;
  }

  static async insertTagTagRel(params) {
    const { tagId, parentId, tagSearchIndex, tagSearchIndexId, type } = params;
    const res = await params.client.query(
      `INSERT INTO "tag_tag_rel" (tag_id, parent_id, tag_search_index, type) 
         VALUES ($1, $2, $3, $4) RETURNING id`,
      [tagId, parentId, tagSearchIndex, type],
    );
    return res.rows[0].id;
  }

  static async insertLevel(params) {
    const {
      title,
      // tag_search_index,
      type,
      // parentId,
      questionCount,
      status,
      createdAt,
      updatedAt,
      linkedXp,
    } = params;
    const res = await params.client.query(
      `INSERT INTO "tag" (title, type, total_no_of_questions, status, created_at, updated_at, linked_xp) 
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        title,
        //tag_search_index,
        type,
        //parentId,
        questionCount,
        status,
        createdAt,
        updatedAt,
        linkedXp,
      ],
    );
    return res.rows[0].id;
  }

  static async insertCategoryOrTopic(params) {
    const {
      title,
      // tag_search_index,
      type,
      icon,
      // parentId,
      questionCount,
      status,
      createdAt,
      updatedAt,
      linkedXp,
    } = params;
    const res = await params.client.query(
      `INSERT INTO "tag" (title, icon, type, total_no_of_questions, status, created_at, updated_at, linked_xp) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        title,
        // tag_search_index,
        icon,
        type,
        // parentId,
        questionCount,
        status,
        createdAt,
        updatedAt,
        linkedXp,
      ],
    );
    return res.rows[0].id;
  }

  static async insertLesson(params) {
    const {
      title,
      // tag_search_index,
      type,
      // parentId,
      questionCount,
      version,
      status,
      createdAt,
      updatedAt,
    } = params;
    const res = await params.client.query(
      `INSERT INTO "tag" (title, type, total_no_of_questions,version, status, created_at, updated_at) 
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [title, type, questionCount, version, status, createdAt, updatedAt],
    );
    return res.rows[0].id;
  }

  static async insertQuestion(params) {
    const {
      title,
      // tag_search_index,
      type,
      // parentId,
      questionCount,
      status,
      format,
      version,
      // questionTopicId,
      code,
      createdAt,
      updatedAt,
      linked_xp,
      hint,
      rationale,
    } = params;
    const res = await params.client.query(
      `INSERT INTO "tag" (title, type, total_no_of_questions, status, format, version, code, created_at, updated_at, linked_xp, hint, rationale) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
      [
        title,
        type,
        questionCount,
        status,
        format,
        version,
        code,
        createdAt,
        updatedAt,
        linked_xp,
        hint,
        rationale,
      ],
    );
    return res.rows[0].id;
  }

  static async updateTagQuestionCount(params) {
    const { client, tagId, questionCount } = params;
    const query = 'UPDATE tag SET total_no_of_questions = $1 WHERE id = $2';
    const values = [questionCount, tagId];
    await client.query(query, values);
  }

  static async updateXP(client, tagId, totalXP) {
    const query = 'UPDATE tag SET linked_xp = linked_xp + $1 WHERE id = $2';
    const values = [totalXP, tagId];
    await client.query(query, values);
  }

  static async getDirectChildren(params) {
    const { id } = params;
    const query = `SELECT count(*) AS dependents FROM tag WHERE parent_id = $1`;
    const result = await pool.query(query, [id]);
    const dependents = result.rows[0].dependents;
    return dependents;
  }
  static async updateDirectChildren(client, tagId, directChildCount) {
    const query =
      'UPDATE tag SET direct_children = direct_children + $1 WHERE id = $2';
    const values = [directChildCount, tagId];
    await client.query(query, values);
  }

  static async fetchRelByPathAndType(params) {
    const { path, type } = params;
    const query = `SELECT * FROM "tag_tag_rel" WHERE tag_search_index = '${path}' AND type = '${type}'`;
    const response = await pool.query(query);
    return response.rows[0];
  }

  static async createDomain(params) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const tagKeys = Object.keys(params).map((key) => `"${key}"`);
      const tagValues = Object.values(params);
      const tagPlaceholders = tagKeys.map((_, index) => `$${index + 1}`);

      const tagQuery =
        'INSERT INTO "tag" (' +
        tagKeys.join(', ') +
        ') VALUES (' +
        tagPlaceholders.join(', ') +
        ') RETURNING *;';

      const tagResponse = await client.query(tagQuery, tagValues);
      const tag = tagResponse.rows[0];

      const tagTagRelQuery = `INSERT INTO "tag_tag_rel" (tag_id, parent_id, tag_search_index, tag_search_index_id, type) 
         VALUES ($1, $2, $3, $4, $5) RETURNING id`;

      const tagTagRelValues = [
        tag.id,
        null,
        params.title,
        tag.id,
        CONSTANTS.DOMAIN,
      ];
      await client.query(tagTagRelQuery, tagTagRelValues);

      await client.query('COMMIT');
      return tag;
    } catch (error) {
      await client.query('ROLLBACK');
      throw new CustomError(ERROR_CODES.COULD_NOT_SAVE_DATA_IN_DB);
    } finally {
      client.release();
    }
  }

  static async createCategory(params) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const tagKeys = Object.keys(params.category).map((key) => `"${key}"`);
      const tagValues = Object.values(params.category);
      const tagPlaceholders = tagKeys.map((_, index) => `$${index + 1}`);

      const tagQuery =
        'INSERT INTO "tag" (' +
        tagKeys.join(', ') +
        ') VALUES (' +
        tagPlaceholders.join(', ') +
        ') RETURNING *;';

      const tagResponse = await client.query(tagQuery, tagValues);
      const tag = tagResponse.rows[0];

      const tagTagRelQuery = `INSERT INTO "tag_tag_rel" (tag_id, parent_id, tag_search_index, tag_search_index_id, type) 
      VALUES ($1, $2, $3, $4, $5) RETURNING id`;

      const tagSearchIndex = `${params.domain.title}-${params.category.title}`;
      const tagSearchIndexId = `${params.domain.id}-${tag.id}`;

      const tagTagRelValues = [
        tag.id,
        params.domain.id,
        tagSearchIndex,
        tagSearchIndexId,
        CONSTANTS.CATEGORY,
      ];

      await client.query(tagTagRelQuery, tagTagRelValues);
      await client.query('COMMIT');
      return tag;
    } catch (error) {
      await client.query('ROLLBACK');
      throw new CustomError(ERROR_CODES.COULD_NOT_SAVE_DATA_IN_DB);
    } finally {
      client.release();
    }
  }

  static async createTopic(params) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const tagKeys = Object.keys(params.topic).map((key) => `"${key}"`);
      const tagValues = Object.values(params.topic);
      const tagPlaceholders = tagKeys.map((_, index) => `$${index + 1}`);

      const tagQuery =
        'INSERT INTO "tag" (' +
        tagKeys.join(', ') +
        ') VALUES (' +
        tagPlaceholders.join(', ') +
        ') RETURNING *;';

      const tagResponse = await client.query(tagQuery, tagValues);
      const tag = tagResponse.rows[0];

      const tagTagRelQuery = `INSERT INTO "tag_tag_rel" (tag_id, parent_id, tag_search_index, tag_search_index_id, type) 
      VALUES ($1, $2, $3, $4, $5) RETURNING id`;

      const tagSearchIndex = `${params.domain.title}-${params.category.title}-${params.topic.title}`;
      const tagSearchIndexId = `${params.domain.id}-${params.category.tag_id}-${tag.id}`;

      const tagTagRelValues = [
        tag.id,
        params.category.tag_id,
        tagSearchIndex,
        tagSearchIndexId,
        CONSTANTS.TOPIC,
      ];

      await client.query(tagTagRelQuery, tagTagRelValues);
      await client.query('COMMIT');
      return tag;
    } catch (error) {
      await client.query('ROLLBACK');
      throw new CustomError(ERROR_CODES.COULD_NOT_SAVE_DATA_IN_DB);
    } finally {
      client.release();
    }
  }

  static async updateStats(
    questionId,
    questionType,
    wrongCount,
    rightCount,
    totalAttempts,
    reportCount,
    totalTimeSpent,
    hintCount,
  ) {
    const query = `UPDATE tag SET
      incorrect_attempts = incorrect_attempts + $3, 
      correct_attempts = correct_attempts + $4, 
      total_attempts = total_attempts + $5, 
      report_count = report_count + $6, 
      time_spent = time_spent + $7, 
      hint_count = hint_count + $8 
      WHERE id = $1 
      AND format = $2
    `;
    const result = await pool.query(query, [
      questionId,
      questionType,
      wrongCount,
      rightCount,
      totalAttempts,
      reportCount,
      totalTimeSpent,
      hintCount,
    ]);
    return result.rows[0];
  }

  static async getParentId(params) {
    const query = `SELECT id, parent_id FROM "tag_tag_rel" WHERE tag_id = $1`;
    const result = await pool.query(query, [params.id]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getDirectDescendents(parentId, userId) {
    const query = `
      SELECT t.id, t.title, t.type, ttr.parent_id, 
      t.total_no_of_questions, t.abbreviation, t.icon, 
      COALESCE(ut.user_answer_count, 0) as user_answer_count, 
      t.direct_children, t.status, 0 as progress from tag t 
      inner join tag_tag_rel ttr on (t.id = ttr.tag_id) 
      left join user_tag ut on (t.id = ut.tag_id) AND ut.user_id = $2
      where ttr.parent_id = $1
    `;
    const result = await pool.query(query, [parentId, userId]);
    if (result.rows.length === 0) return null;
    return result.rows;
  }
}

module.exports = { TagDal };

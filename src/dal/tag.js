const { DateTime } = require('luxon');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { getTableName } = require('../utils/common');

class TagDal {
  static async sequenceHandler(_pool) {
    const query = `
      DO $$
      DECLARE
        seq_name TEXT;
        max_id BIGINT;
      BEGIN
        SELECT pg_get_serial_sequence('tag', 'id') INTO seq_name;
        SELECT COALESCE(MAX(id), 0) INTO max_id FROM tag;
        IF seq_name IS NOT NULL THEN
          EXECUTE format('SELECT setval(%L, %s)', seq_name, max_id);
        END IF;
      END$$;
    `;
    await _pool.query(query);
    const queryttr = `
      DO $$
      DECLARE
        seq_name TEXT;
        max_id BIGINT;
      BEGIN
        SELECT pg_get_serial_sequence('tag_tag_rel', 'id') INTO seq_name;
        SELECT COALESCE(MAX(id), 0) INTO max_id FROM tag_tag_rel;
        IF seq_name IS NOT NULL THEN
          EXECUTE format('SELECT setval(%L, %s)', seq_name, max_id);
        END IF;
      END$$;
    `;
    await _pool.query(queryttr);
  }
  
  static async tagReport() {
    let query = `
    SELECT
      id,
      title,
      "type",
      icon,
      images_url->>'hintUrl' AS hint_url,
      images_url->>'rationaleUrl' AS rationale_url
    FROM tag
    WHERE "type" = 'question'
      AND (
        (icon IS NOT NULL AND icon <> '')
        OR (images_url->>'hintUrl' IS NOT NULL AND images_url->>'hintUrl' <> '')
        OR (images_url->>'rationaleUrl' IS NOT NULL AND images_url->>'rationaleUrl' <> '')
      )
      ORDER BY id;
    `;
    const result = await pool.query(query);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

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

  static async getDataByParentAndType(parentId, type, userRole, targetRole) {
    if((userRole === CONSTANTS.CRNA || userRole === CONSTANTS.SRNA) && targetRole){
        return []
    } 
    if (userRole === CONSTANTS.ADMIN && !targetRole) {
        targetRole = CONSTANTS.SRNA
    }
    const effectiveRole = targetRole || userRole;
    const tagTable = getTableName("tag", effectiveRole);
    const tagTagRelTable = getTableName("tag_tag_rel", effectiveRole);

    parentId = parentId.split(",");
    let query = `
        SELECT *
        FROM ${tagTable} t 
        inner join ${tagTagRelTable} ttr 
        on t.id = ttr.tag_id 
        WHERE ttr.parent_id IS NOT NULL
        AND 
        ${parentId.length > 1 ? `ttr.parent_id IN (${parentId.join(', ')})` : `ttr.parent_id = ${parentId}`}
        AND t.type = $1
      `;
    if (userRole === CONSTANTS.CRNA || userRole === CONSTANTS.SRNA) {
      query += `
          AND t.status = 'active'
        `;
    }
    const result = await pool.query(query, [type]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }  

  static async getByIndex(index, value) {
    const query = `SELECT t.*, ttr.tag_search_index FROM tag t inner join tag_tag_rel ttr on t.id = ttr.tag_id WHERE t.${index} = $1 `;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getTopicByIndex(index, value) {
    const query = `SELECT t.*, ttr.tag_search_index FROM tag t inner join tag_tag_rel ttr on t.id = ttr.tag_id WHERE t.${index} = $1 and t.type = 'topic'`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getTopicByTitle(value) {
    const query = `
    SELECT t.*, ttr.tag_search_index 
    FROM tag t 
    INNER JOIN tag_tag_rel ttr ON t.id = ttr.tag_id 
    WHERE t.title ILIKE $1 AND t.type = 'topic'
  `;
  const result = await pool.query(query, [`%${value}%`]);
  
  if (result.rows.length === 0) return null;
  return result.rows[0];
  }

  static async getQuestionByTitle(value) {
    const query = `
    SELECT t.*, ttr.tag_search_index 
    FROM tag t 
    INNER JOIN tag_tag_rel ttr ON t.id = ttr.tag_id 
    WHERE t.title ILIKE $1 AND t.type = 'question'
  `;
  
  const result = await pool.query(query, [`%${value}%`]);
  
  if (result.rows.length === 0) return null;
  return result.rows[0];
  }

  static async getTagAndTagTagRel(id) {
    const query = `SELECT t.*, ttr.tag_search_index, ttr.parent_id, ttr.id as tag_tag_id  FROM "tag" t 
    INNER JOIN tag_tag_rel ttr on (t.id = ttr.tag_id) 
    WHERE t.id = $1`;
    const result = await pool.query(query, [id]);
    if (result.rows.length === 0) return null;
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
      tag q 
      INNER JOIN tag_tag_rel ttr on q.id = ttr.tag_id 
      INNER JOIN question_option qo ON q.id = qo.question_id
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

  static async listQuestionsByLevel(levelId) {
  const query = `
    SELECT 
      q.id AS question_id,
      q.title AS question_title,
      q.reference,
      q.format AS question_type,
      q.title AS statement,
      COALESCE(q.icon, '') AS icon,
      COALESCE(q.images_url->>'hintUrl', '') AS hint_url,
      COALESCE(q.images_url->>'rationaleUrl', '') AS rationale_url,
      q.status AS metadata_status,
      q.hint,
      q.rationale AS rational,
      q.version AS question_version,
      l.id AS lesson_id,
      l.title AS lesson_title,
      json_agg(
        jsonb_build_object(
          'optionId', qo.id,
          'optionText', qo.option
        )
      ) AS options
    FROM tag l
    -- Lessons under Level
    INNER JOIN tag_tag_rel level_to_lesson ON level_to_lesson.tag_id = l.id
    -- Questions under Lesson
    INNER JOIN tag_tag_rel lesson_to_question ON lesson_to_question.parent_id = l.id
    INNER JOIN tag q ON q.id = lesson_to_question.tag_id AND q.status = 'active'
    INNER JOIN question_option qo ON qo.question_id = q.id
    WHERE level_to_lesson.parent_id = $1
      AND l.status = 'active'
    GROUP BY q.id, l.id
    ORDER BY l.id, q.id;
  `;

  const result = await pool.query(query, [levelId]);
  return result.rows.length ? result.rows : [];
}


  // static async getLevelsWithStatus(topicId, userId) {
  //   const query = `
  //     SELECT
  //       t.id AS tag_id,
  //       t.title AS tag_title,
  //       t.type AS tag_type,
  //       t.parent_id AS parent_id,
  //       t.total_no_of_questions AS total_questions,
  //       t.tag_search_index AS tag_search_index,
  //       t.status AS status,
  //       'start' AS user_tag_status
  //     FROM
  //       tag t
  //     LEFT JOIN
  //       user_tag ut ON t.id = ut.tag_id AND ut.tag_type = 'level' AND ut.parent_id = $1 AND ut.user_id = $2
  //     INNER JOIN
  //       tag parent ON t.parent_id = parent.id AND parent.status = 'active'
  //     WHERE
  //       t.parent_id = $1
  //       AND t.total_no_of_questions > 0
  //   `;

  //   const result = await pool.query(query, [topicId, userId]);
  //   if (result.rows.length === 0) return [];
  //   return result.rows;
  // }

  // static async getLessonsByLevel(levelIds, userId) {
  //   const query = `
  //   SELECT
  //     t.id AS tag_id,
  //     t.title AS tag_title,
  //     t.type AS tag_type,
  //     t.parent_id AS parent_id,
  //     t.total_no_of_questions AS total_questions,
  //     t.tag_search_index AS tag_search_index,
  //     t.status AS status,
  //     t.lesson_version AS lesson_version,
  //     t.lesson_xp as lesson_xp,
  //     COALESCE(ut.status, 'start') AS user_tag_status
  //   FROM
  //     tag t
  //   LEFT JOIN
  //     user_tag ut ON t.id = ut.tag_id AND ut.tag_type = 'lesson' AND ut.user_id = $2
  //   WHERE
  //     t.parent_id = ANY($1::int[])
  // `;
  //   const result = await pool.query(query, [levelIds, userId]);
  //   if (result.rows.length === 0) return [];
  //   return result.rows;
  // }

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

  static async getChildTagCount(tagId) {
    const query = `
    SELECT
      CAST(COUNT(*) AS INTEGER) AS tag_count 
    FROM
      tag t inner join tag_tag_rel ttr on 
      (t.id = ttr.tag_id)
    WHERE
      ttr.parent_id = $1;
  `;
    const result = await pool.query(query, [tagId]);
    const tagCount = result.rows[0].tag_count;
    return tagCount;
  }

  static async getQuestionByQuestionId(question) {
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
      tag q 
      INNER JOIN tag_tag_rel ttr on q.id = ttr.tag_id 
      INNER JOIN question_option qo ON q.id = qo.question_id
    WHERE 
        q.id = $1 AND q.format = $2 AND q.status = 'active'
    GROUP BY 
        q.id
    ORDER BY 
        q.id;
    `;
    const result = await pool.query(query, [
      question.question_id,
      question.question_type,
    ]);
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

  static async updateJSONById(id, array) {
    let value = array[0].value === 'null' ? 'null' : `$1::jsonb`;
    const query = `UPDATE "tag" SET ${array[0].column} = jsonb_set(COALESCE(${array[0].column}, '{}'), '{${array[0].nested}}', ${value}, true) WHERE id = ${id};`;
    const params = array[0].value === 'null' ? [] : [JSON.stringify(array[0].value)];
    const result = await pool.query(query, params);
    return result;
  }

  static async addReasonById(id, obj) {
    const query = `
        UPDATE "tag" 
        SET flag_reason = flag_reason || $1::jsonb[]
        WHERE id = $2;
    `;
    const result = await pool.query(query, [[obj], id]);
    return result;
  }

  static async resetReasonById(id) {
    const query = `
    UPDATE "tag" 
      SET flag_reason = '{}'::jsonb[] 
    WHERE id = $1;
  `;
    const result = await pool.query(query, [id]);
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
    await this.sequenceHandler(pool);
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
    await this.sequenceHandler(pool);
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
    let { fromDate, toDate } = params.filters;
    const offset = (page - 1) * limit;
    let baseQuery = `SELECT t.id, t.title, t.status, t.icon, ttr.parent_id, t.created_by, t.created_at FROM tag t 
    inner join tag_tag_rel ttr on (t.id = ttr.tag_id) `;
    let whereClauses = this.consoleTagQueryFilteration(params);

    if (fromDate) {
      fromDate = new Date(fromDate);
      fromDate = fromDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    if (toDate) {
      toDate = new Date(toDate);
      toDate = toDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    if (fromDate && toDate) {
      whereClauses.push(`t.created_at BETWEEN '${fromDate}' AND '${toDate}'`);
    } else if (fromDate) {
      whereClauses.push(`t.created_at >= '${fromDate}'`);
    } else if (toDate) {
      whereClauses.push(`t.created_at <= '${toDate}'`);
    }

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
    if (
      Array.isArray(params.filters.categoryId) &&
      params.filters.categoryId.length > 0
    ) {
      const categoryIdList = params.filters.categoryId.join(', ');
      whereClauses.push(`ttr.parent_id IN (${categoryIdList})`);
    }

    return whereClauses;
  }

  static generateListConsoleTagsQuery(params) {
    const { page, limit } = params;
    let { fromDate, toDate } = params.filters;
    const offset = (page - 1) * limit;
    let baseQuery = `SELECT t.id, t.title, t.type, t.status, t.icon, t.created_by,
       t.created_at, ttr.tag_search_index, 
       ttr.parent_id FROM tag t INNER JOIN tag_tag_rel ttr on t.id = ttr.tag_id`;
    let whereClauses = this.consoleTagQueryFilteration(params);

    if (fromDate) {
      fromDate = new Date(fromDate);
      fromDate = fromDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    if (toDate) {
      toDate = new Date(toDate);
      toDate = toDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    if (fromDate && toDate) {
      whereClauses.push(`t.created_at BETWEEN '${fromDate}' AND '${toDate}'`);
    } else if (fromDate) {
      whereClauses.push(`t.created_at >= '${fromDate}'`);
    } else if (toDate) {
      whereClauses.push(`t.created_at <= '${toDate}'`);
    }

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

  static async getCategoryByNameTagTagRel(name) {
    const query = `SELECT * FROM tag t INNER JOIN tag_tag_rel ttr on t.id = ttr.tag_id WHERE t.title = $1 AND t.type = 'category'`;
    const result = await pool.query(query, [name]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getDomainByNameTagTagRel(name) {
    const query = `SELECT * FROM tag t INNER JOIN tag_tag_rel ttr on t.id = ttr.tag_id WHERE t.title = $1 AND t.type = 'domain'`;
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

  static async getCategoryById(value, roleType) {
    const tagTable = roleType === CONSTANTS.CRNA ? 'crna_tag' : 'tag';
    const tagRelTable = roleType === CONSTANTS.CRNA ? 'crna_tag_tag_rel' : 'tag_tag_rel';
    const query = `SELECT * FROM ${tagTable} t INNER JOIN ${tagRelTable} ttr ON t.id = ttr.tag_id WHERE t.id = $1 AND t.type = 'category'`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
}


 
static async getTopicByName(name, tagSearchIndex, roleType) {
  const tagRelTable = roleType === CONSTANTS.CRNA ? 'crna_tag_tag_rel' : 'tag_tag_rel';

  let query = `SELECT * FROM tag t INNER JOIN ${tagRelTable} ttr ON t.id = ttr.tag_id WHERE t.title = $1 AND t.type = 'topic'`;
  let params = [name];
  if (tagSearchIndex) {
    params.push(tagSearchIndex);
    query += ` AND ttr.tag_search_index = $2`;
  }

  const result = await pool.query(query, params);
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

  static generateListFlaggedQuestionsQuery(params) {
    const { page, limit } = params;
    const offset = (page - 1) * limit;
    let baseQuery = `
    select 
      q.id AS question_id, 
      q.title AS question_title, 
      q.format, 
      q.created_by, 
      q.created_at, 
      q.status, 
      q.icon,
      q.images_url->>'hintUrl' AS hint_url,
      q.images_url->>'rationaleUrl' AS rationale_url,
      q.report_count, 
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
      WHERE q.report_count > 0`;

    let countQuery = `SELECT COUNT(*) AS total_row_count 
    FROM (${baseQuery}) AS subquery `;

    const paginatedQuery = `${baseQuery} ORDER BY q.id LIMIT ${limit} OFFSET ${offset};`;
    return {
      paginatedQuery,
      countQuery,
    };
  }

  static generateListQuestionsQuery(params) {
    const { page, limit, filters } = params;
    let { name, status, fromDate, toDate, topicId, type, flagged, hasImage } = filters;
    const offset = (page - 1) * limit;
    let baseQuery = `
    WITH RECURSIVE tag_hierarchy AS (
    SELECT 
      q.id AS question_id,
      q.title AS question_title,
      COALESCE(q.icon, '') AS icon,
      COALESCE(q.images_url->>'hintUrl', '') AS hint_url,
      COALESCE(q.images_url->>'rationaleUrl', '') AS rationale_url,
      q.format,
      q.created_by,
      q.created_at,
      q.status,
      q.report_count,
      q.flag_reason,
      ttr.tag_id,
      ttr.parent_id
    FROM 
      tag q
    LEFT JOIN 
      tag_tag_rel ttr ON q.id = ttr.tag_id
    WHERE 
      q.type = 'question'

    UNION ALL
    SELECT 
      th.question_id,
      th.question_title,
      th.icon,
      th.hint_url,
      th.rationale_url,
      th.format,
      th.created_by,
      th.created_at,
      th.status,
      th.report_count,
      th.flag_reason,
      ttr.tag_id,
      ttr.parent_id
    FROM 
      tag_hierarchy th
    INNER JOIN 
      tag_tag_rel ttr ON th.parent_id = ttr.tag_id
    )

    SELECT 
      th.question_id, 
      th.question_title, 
      th.icon,
      th.hint_url,
      th.rationale_url,
      th.format, 
      th.created_by, 
      th.created_at, 
      th.status, 
      th.report_count,
      th.flag_reason,
      t.id AS topic_id, 
      t.title AS topic_title

    FROM 
      tag_hierarchy th
    LEFT JOIN 
      tag t ON th.parent_id = t.id AND t.type = 'topic'
    LEFT JOIN 
      "user" u ON th.created_by = u.id
    `;
    const whereClauses = [];

    if (Array.isArray(name) && name.length > 0) {
      const nameConditions = name.map(
        (n) => `th.question_title ILIKE '%${n.replace(/'/g, "''")}%'`,
      );
      whereClauses.push(`(${nameConditions.join(' OR ')})`);
    }
    if (Array.isArray(status) && status.length > 0) {
      const statusList = status.map((n) => `'${n}'`).join(', ');
      whereClauses.push(`th.status IN (${statusList})`);
    }
    if (flagged === true) {
      whereClauses.push(`th.report_count > 0`);
    } else if (flagged === false) {
      whereClauses.push(`th.report_count = 0`);
    }
    if (Array.isArray(type) && type.length > 0) {
      const typeList = type.map((n) => `'${n}'`).join(', ');
      whereClauses.push(`th.format IN (${typeList})`);
    }
    if (topicId && Array.isArray(topicId) && topicId.length > 0) {
      const topicIdList = topicId.join(', ');
      whereClauses.push(`t.id IN (${topicIdList})`);
    }

    if(typeof hasImage === "boolean") {
      whereClauses.push(`
          ${hasImage
            ? "(th.rationale_url <> '' OR th.hint_url <> '' OR th.icon <> '')" 
            : "(th.rationale_url = '' AND th.hint_url = '' AND th.icon = '')"}
      `)
    }


    if (fromDate) {
      fromDate = new Date(fromDate);
      fromDate = fromDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    if (toDate) {
      toDate = new Date(toDate);
      toDate = toDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    if (fromDate && toDate) {
      whereClauses.push(`th.created_at BETWEEN '${fromDate}' AND '${toDate}'`);
    } else if (fromDate) {
      whereClauses.push(`th.created_at >= '${fromDate}'`);
    } else if (toDate) {
      whereClauses.push(`th.created_at <= '${toDate}'`);
    }

    if(typeof filters?.orphanQuestions === "boolean") whereClauses.push(`t.id IS ${filters?.orphanQuestions ? 'NULL' : 'NOT NULL'} AND th.tag_id IS ${filters?.orphanQuestions ? 'NULL' : 'NOT NULL'}`)

    if (whereClauses.length > 0) {
      baseQuery += ' WHERE ' + whereClauses.join(' AND ');
    }

    let countQuery = `SELECT COUNT(*) AS total_row_count 
    FROM (${baseQuery}) AS subquery `;

    const paginatedQuery = `${baseQuery} 
    ORDER BY 
      th.question_id
    LIMIT ${limit} OFFSET ${offset};`;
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
        COALESCE(t.icon, '') AS icon,
        COALESCE(t.images_url->>'hintUrl', '') AS hint_url,
        COALESCE(t.images_url->>'rationaleUrl', '') AS rationale_url,
        t.type,
        t.flag_reason as reason, 
        t.report_count,
        t.hint,
        t.rationale as rational,
        t.reference, 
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

  static async prepareQuestionStatisticsDashboardData() {
    let query = `
      SELECT 
        t.id,
        t.title,
        SPLIT_PART(ttr.tag_search_index, '-', 2) AS category_title,
        
        COALESCE((t.correct_attempts * 100 / NULLIF(t.total_attempts, 0)), 0) AS correct_attempts_percentage,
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
      SELECT t.id, t.title, t.type, ttr.parent_id, t.total_no_of_questions, t.sort_order,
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
      SELECT t.id, t.title, t.type, ttr.parent_id, t.total_no_of_questions, t.sort_order, 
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
    const query = `SELECT tag.id, total_no_of_questions FROM "tag_tag_rel"  inner join "tag" on (tag_tag_rel.tag_id = tag.id) WHERE tag_tag_rel.tag_search_index = '${tag_search_index}' AND tag_tag_rel.type = '${type}'`;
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
    await this.sequenceHandler(params.client);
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
    await this.sequenceHandler(params.client);
    const { tagId, parentId, tagSearchIndex, tagSearchIndexId, type } = params;
    const res = await params.client.query(
      `INSERT INTO "tag_tag_rel" (tag_id, parent_id, tag_search_index, type) 
         VALUES ($1, $2, $3, $4) RETURNING id`,
      [tagId, parentId, tagSearchIndex, type],
    );
    return res.rows[0].id;
  }

  static async insertLevel(params) {
    await this.sequenceHandler(params.client);
    const {
      title,
      type,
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

  static async insertCategoryOrTopic(params) {
    await this.sequenceHandler(params.client);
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
    await this.sequenceHandler(params.client);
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
    await this.sequenceHandler(params.client);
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
      images,
      rationale,
      hint
    } = params;
   // console.log({params})
   try{ 
   const res = await params.client.query(
      `INSERT INTO "tag" (title, type, total_no_of_questions, status, format, version, code, created_at, updated_at, linked_xp, icon, rationale, hint) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id`,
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
        images,
        rationale,
        hint
      ],
    );
    return res.rows[0].id;
  } catch(err) {
    console.log({error: err.message})
    return null
  }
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

  static async incrementTotalQuestions(params) {
    const { client, tagId, questionCount } = params;
    const query = 'UPDATE tag SET total_no_of_questions = total_no_of_questions + $1 WHERE id = $2';
    const values = [questionCount, tagId];
    await client.query(query, values);
  }

  // static async updateDirectChildren(client, tagId, directChildCount) {
  //   const query =
  //     'UPDATE tag SET direct_children = direct_children + $1 WHERE id = $2';
  //   const values = [directChildCount, tagId];
  //   await client.query(query, values);
  // }

  static async fetchRelByPathAndType(params) {
    const { path, type } = params;
    const query = `SELECT * FROM "tag_tag_rel" WHERE tag_search_index = '${path}' AND type = '${type}'`;
    const response = await pool.query(query);
    return response.rows[0];
  }

  static async createDomain(params) {
    const client = await pool.connect();
    await this.sequenceHandler(pool);
    try {
      await client.query('BEGIN');

      const tagKeys = Object.keys(params).map((key) => `"${key}"`);
      const tagValues = Object.values(params);
      const tagPlaceholders = tagKeys.map((_, index) => `$${index + 1}`);
      console.log('tagKeys', tagKeys);
      console.log('tagValues', tagValues);
      console.log('tagPlaceholders', tagPlaceholders);
      const tagQuery =
        'INSERT INTO "tag" (' +
        tagKeys.join(', ') +
        ') VALUES (' +
        tagPlaceholders.join(', ') +
        ') RETURNING *;';
      console.log('tagQuery', tagQuery);  
      const tagResponse = await client.query(tagQuery, tagValues);
      console.log('tagResponse', tagResponse);
      const tag = tagResponse.rows[0];
      console.log('tag', tag);
      const tagTagRelQuery = `INSERT INTO "tag_tag_rel" (tag_id, parent_id, tag_search_index, type) 
         VALUES ($1, $2, $3, $4) RETURNING id`;
      console.log('tagTagRelQuery', tagTagRelQuery);
      const tagTagRelValues = [tag.id, null, params.title, CONSTANTS.DOMAIN];
      console.log('tagTagRelValues', tagTagRelValues);
      await client.query(tagTagRelQuery, tagTagRelValues);
      console.log('tagTagRelValues', tagTagRelValues);
      await client.query('COMMIT');
      return tag;
    } catch (error) {
      await client.query('ROLLBACK');
      console.log('error in create domain', error);
      throw new CustomError(ERROR_CODES.COULD_NOT_SAVE_DATA_IN_DB);
    } finally {
      client.release();
    }
  }

  static async createCategory(params) {
    const client = await pool.connect();
    await TagDal.sequenceHandler(pool);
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

      const tagTagRelQuery = `INSERT INTO "tag_tag_rel" (tag_id, parent_id, tag_search_index, type) 
      VALUES ($1, $2, $3, $4) RETURNING id`;

      const tagSearchIndex = `${params.domain.title}-${params.category.title}`;

      const tagTagRelValues = [
        tag.id,
        params.domain.id,
        tagSearchIndex,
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
    await TagDal.sequenceHandler(pool);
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

      const tagTagRelQuery = `INSERT INTO "tag_tag_rel" (tag_id, parent_id, tag_search_index, type) 
      VALUES ($1, $2, $3, $4) RETURNING id`;

      const tagSearchIndex = `${params.domain.title}-${params.category.title}-${params.topic.title}`;

      const tagTagRelValues = [
        tag.id,
        params.category.tag_id,
        tagSearchIndex,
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


 



  static async updateStats({
    questionId,
    questionType,
    wrongCount,
    rightCount,
    totalAttempts,
    totalTimeSpent,
    hintCount,
  }) {
    const query = `UPDATE tag SET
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

  static async getParentId(params) {
    const query = `SELECT id, parent_id FROM "tag_tag_rel" WHERE tag_id = $1`;
    const result = await pool.query(query, [params.id]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getDirectDescendents(parentId, userId) {
    const query = `
      SELECT DISTINCT t.id, t.title, t.type, ttr.parent_id,
      t.abbreviation, t.icon, t.reference,  
      0 as progress from tag t 
      inner join tag_tag_rel ttr on (t.id = ttr.tag_id) 
      left join user_tag ut on (t.id = ut.tag_id) AND ut.user_id = $2
      where ttr.parent_id = $1 order by t.title
    `;
    const result = await pool.query(query, [parentId, userId]);
    if (result.rows.length === 0) return null;
    return result.rows;
  }

  static async getAllTagsHierarchy(userId) {
    const query = `
      SELECT 
        t.id, t.title, t.type, ttr.parent_id, t.sort_order,
        t.abbreviation, t.icon,
        t.total_no_of_questions
      FROM tag t
      INNER JOIN tag_tag_rel ttr ON t.id = ttr.tag_id 
      WHERE t.status = 'active' AND t.type IN ('domain', 'category', 'topic', 'level', 'lesson' )
      ORDER BY t.type, t.title
    `;
    const result = await pool.query(query)
    return result.rows;
  }
  
  static async getParentDataInHierarchy(directParentId) {
    const query = `
    WITH RECURSIVE ancestors AS (
      SELECT 
          t.*, ttr.parent_id 
      FROM 
          tag t 
      INNER JOIN 
          tag_tag_rel ttr ON t.id = ttr.tag_id 
      WHERE 
          t.id = $1 
  
      UNION ALL 
  
      SELECT 
          t.*,  ttr.parent_id 
      FROM 
          tag t 
      INNER JOIN 
          tag_tag_rel ttr ON t.id = ttr.tag_id 
      INNER JOIN 
          ancestors a ON a.parent_id = t.id 
      )
      SELECT * FROM ancestors;
    `;
    const result = await pool.query(query, [directParentId]);
    if (result.rows.length === 0) return null;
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
          LEFT JOIN tag t ON p.id = t.id AND p.type = t.type;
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

  static async getTagSearchIndex(params) {
    const query = `SELECT tag_search_index FROM "tag_tag_rel" WHERE tag_id = ${params}`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0].tag_search_index;
  }

  static async incrementNotesCountById(id, role) {
    const table = role === CONSTANTS.CRNA ? 'crna_tag' : 'tag';
      const query = `
    UPDATE "${table}" 
    SET total_notes = total_notes + 1
    WHERE id = $1;
  `;

    const result = await pool.query(query, [id]);
    return result;
  }
  static async isTagQuestion(id) {
  
    const query = `
      SELECT * FROM tag
      WHERE id = $1
        AND type = $2
    `;
  
    const result = await pool.query(query, [id, 'question']);
    return result.rows.length;
  }
  

  static async addReasonAndIncrementReportCountById(id, obj) {
    const query = `
        UPDATE "tag" 
        SET flag_reason = flag_reason || $1::jsonb[], report_count = report_count + 1
        WHERE id = $2;
    `;
    const result = await pool.query(query, [[obj], id]);
    return result;
  }

  static async getByTagIdAndParentId(params) {
    const query = `SELECT *  FROM "tag_tag_rel" 
    WHERE tag_id = $1 AND parent_id = $2`;
    const result = await pool.query(query, [params.tagId, params.parentId]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getTutorialImages(platform, userId) {
    let query = `
      SELECT 
        ti.title, 
        ti.url,
        COALESCE(ut.is_completed, FALSE) AS is_completed
      FROM 
        tutorial_image AS ti
      LEFT JOIN (
        SELECT DISTINCT ON (title) title, is_completed
        FROM user_tutorial
        WHERE user_id = ${userId}
      ) AS ut
        ON ti.title = ut.title
      WHERE ti.type = '${platform}'
      ORDER BY ti.title, ti.order;
    `;

    const result = await pool.query(query);

    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getLessonXp(questionIds) {
    let query = `SELECT SUM(linked_xp) AS xp
      FROM tag
    WHERE id = ANY ($1);`;
    const result = await pool.query(query, [questionIds]);
    if (result.rows.length === 0) return [];
    return result.rows[0].xp * 1;
  }

  static async getAllLessonsByLevelId(value) {
    let query = `SELECT ttr.* FROM tag_tag_rel ttr INNER JOIN tag t on ttr.tag_id = t.id WHERE "parent_id" = $1 AND t.title <> 'Revised Lesson'`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getRevisedLessonByLevelId(value) {
    let query = `SELECT ttr.* FROM tag_tag_rel ttr INNER JOIN tag t on ttr.tag_id = t.id WHERE "parent_id" = $1 AND t.title = 'Revised Lesson'`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async saveTutorialProgress(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_tutorial" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async prepareHierarchyFromTopics(topics) {
    const topicsPlaceholders = topics === null ? null : topics.join(', ');
    let query = `
      WITH RECURSIVE tag_hierarchy AS (
        SELECT t.id, t.title, t.type, ttr.parent_id
        FROM tag t
        LEFT JOIN tag_tag_rel ttr ON ttr.tag_id = t.id
        ${topicsPlaceholders ? `WHERE t.id IN (${topicsPlaceholders})` : ''}

        UNION ALL

        SELECT t.id, t.title, t.type, ttr.parent_id
        FROM tag t
        LEFT JOIN tag_tag_rel ttr ON ttr.tag_id = t.id
        INNER JOIN tag_hierarchy th ON th.parent_id = t.id
      )
    
      SELECT DISTINCT 
        th.id,
        th.title,
        th.type
      FROM tag_hierarchy th
      WHERE 
        th.type IN ('domain', 'category', 'topic')
    `;
    const response = await pool.query(query);
    return response.rows;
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
        FROM tag t
        JOIN tag_tag_rel ttr ON t.id = ttr.tag_id 
        LEFT JOIN question_option qo ON qo.question_id = t.id
        WHERE t.${index} = $1 
        GROUP BY t.id, ttr.tag_search_index
    `;
    const result = await pool.query(query, [value]);
    if (!result.rows.length) return null;
    return result.rows[0];
  }

  static async isTagOfType(id, type) {
    const query = `
      SELECT * FROM tag
        WHERE 
          id = $1
          AND type = $2
    `;

    const result = await pool.query(query, [id, type]);
    return result.rows.length;
  }

  static async updateByFilter(filter = {}, data = {}) {
    if (!filter || Object.keys(filter).length === 0) return 0;
    if (!data || Object.keys(data).length === 0) return 0;
  
    const setClauses = [];
    const values = [];
  
    // Prepare SET clauses
    Object.entries(data).forEach(([column, value], idx) => {
      // Check if value is an object (e.g., JSON column), convert to string
      if (typeof value === 'object' && value !== null) {
        value = JSON.stringify(value);
      }
  
      setClauses.push(`"${column}" = $${idx + 1}`);
      values.push(value);
    });
  
    // Prepare WHERE clauses
    const filterKeys = Object.keys(filter);
    const whereClauses = filterKeys.map(
      (key, idx) => `"${key}" = $${idx + Object.keys(data).length + 1}`
    );
  
    const filterValues = Object.values(filter);
    values.push(...filterValues);
  
    const query = `
      UPDATE "tag"
      SET ${setClauses.join(', ')}
      WHERE ${whereClauses.join(' AND ')}
    `;
  
    const result = await pool.query(query, values);
    return result.rowCount; // Number of rows updated
  }

  static async getCategoryNameByLevelId(levelId) {
    const query = `
    WITH RECURSIVE upward_hierarchy AS (
    -- Start from the given level ID
      SELECT
        t.id AS tag_id,
        t.title,
        t.type,
        rel.parent_id
      FROM tag t
      JOIN tag_tag_rel rel ON rel.tag_id = t.id
      WHERE t.id = ${levelId}

      UNION ALL

      -- Traverse upwards using parent_id
      SELECT
        parent.id,
        parent.title,
        parent.type,
        rel.parent_id
      FROM upward_hierarchy uh
      JOIN tag_tag_rel rel ON rel.tag_id = uh.parent_id
      JOIN tag parent ON parent.id = rel.parent_id
    )

    -- Final output: get the category in the hierarchy
    SELECT title
    FROM upward_hierarchy
    WHERE type = 'category';
    `;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getQuestionWithOptionsByIndex(index, value) {
    const query = `SELECT 
      t.*,
      JSON_AGG(
          qo.*
      ) AS options
      FROM tag t 
      JOIN question_option qo ON t.id = qo.question_id
      WHERE t.${index} = $1
      GROUP BY t.id`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getByFilter(params) {
    const { filter = {}, pagination = {}, search='', columns=['*'], sortBy={} } = params;
    const { limit, skip } = pagination;

    let qParams = [];
    let whereClauses = `1=1`;

    Object.keys(filter).map(
      (col, indx) => (whereClauses += ` AND ${col} = $${indx + 1}`),
    );
    if (Object.values(filter).length) qParams = [...Object.values(filter)];

    if(search) whereClauses += ` AND title ILIKE '%${search}%'`

    let query = `SELECT 
      ${columns}
      FROM
        tag
      WHERE ${whereClauses}
    `;

    if(sortBy.column) query += ` ORDER BY ${sortBy.column} ${sortBy.value ?? 'DESC'}`

    if (typeof skip == 'number' && typeof limit == 'number')
      query += `  OFFSET ${skip} LIMIT ${limit}`;
    const result = await pool.query(query, qParams);
    return result.rows;
  }
  
}

module.exports = { TagDal };

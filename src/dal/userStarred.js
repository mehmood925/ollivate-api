const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');
const { getTableName } = require('../utils/common');

class UserStarredDal {
  static async create(params) {
    const table = getTableName('user_starred', params.role);
    delete params.role;
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);

        const query = `
      INSERT INTO "${table}" (
        ${keys.join(', ')}
      ) VALUES (
        ${placeholders.join(', ')}
      ) RETURNING *;
    `;
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "user_starred" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "user_starred" WHERE "${index}" = $1`;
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
    const query = `UPDATE "user_starred" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async deleteById(id, role) {
    const table = getTableName("user_starred", role);
    const result = await pool.query(
      `DELETE FROM '${table}' WHERE id = $1 RETURNING *`,
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "user_starred" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByFilter(filter) {
    const table = getTableName("user_starred", filter.role);
    delete filter.role
    const qParams = [];
    let whereClause = '1=1';
    Object.entries(filter).forEach(([key, val], indx) => {
      whereClause += ` AND ${key} = $${indx + 1}`
      qParams.push(val);
    })
    
    const result = await pool.query(
      `DELETE FROM ${table} WHERE ${whereClause} RETURNING *`,
      qParams,
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async getByUserIdAndTagId(params, role) {
    const table = getTableName("user_starred", role);
    const query = `SELECT * FROM ${table} WHERE user_id = $1 AND tag_id = $2`;
    const result = await pool.query(query, [params.user_id, params.tag_id]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllUserStarred(index, value, pagination, filter, search, role, countRecords = false) {
  const tagTable = getTableName('tag', role);
  const userStarredTable = getTableName('user_starred', role);
  const userNoteTable = getTableName('user_note', role);
  const questionOptionTable = getTableName('question_option', role);
  const tagTagRelTable = getTableName('tag_tag_rel', role);
  const domain = role === CONSTANTS.CRNA ? 'category' : 'domain';

  const columns = [];

  if (countRecords) {
    columns.push(`COUNT(us.user_id)`);
  } else {
    columns.push(
      `us.id`,
      `us.tag_id`,
      `t.title AS question_title`,
      `t.hint`,
      `t.rationale`,
      `t.reference`,
      `qo.option AS answer`,
      `th_filtered.hierarchy_types`,
      `CASE
        WHEN un.user_id IS NOT NULL THEN
          JSON_BUILD_OBJECT('content', un.content, 'id', un.id)
        ELSE NULL
      END AS user_note`,
      `COALESCE(th_filtered.sort_order, (SELECT MAX(sort_order) + 1 FROM ${tagTable} WHERE type = '${domain}')) AS sort_order`
    );
  }

    let whereClause = `${index}=$1`;
    const qParams = [value];
    
    if(search){
      whereClause += ` AND t.title ILIKE $${qParams.length + 1}`;
      qParams.push(`%${search}%`);
    }

    if(filter){
      // Dynamically apply filters based on the filter object provided
      Object.keys(filter).forEach(key => {
        if(filter[key]){
          whereClause += ` AND EXISTS (
            SELECT 1 FROM tag_hierarchy th 
            WHERE th.root_id = t.id 
            AND th.tag_type = '${key}' 
            AND th.tag_id = $${qParams.length + 1}
          )`;
          qParams.push(filter[key]); // Add the filter value to query parameters
        }
      });
    }

  let query = `
    WITH RECURSIVE tag_hierarchy AS (
      SELECT 
        t.id AS tag_id,
        t.title AS tag_title,
        t.type AS tag_type,
        t.id AS root_id,
        t.sort_order
      FROM ${tagTable} t
      WHERE t.id IN (
        SELECT us.tag_id FROM ${userStarredTable} us WHERE us.user_id = $1
      )
      UNION ALL
      SELECT 
        t.id AS tag_id,
        t.title AS tag_title,
        t.type AS tag_type,
        th.root_id,
        t.sort_order
      FROM tag_hierarchy th
      INNER JOIN ${tagTagRelTable} ttr ON th.tag_id = ttr.tag_id
      INNER JOIN ${tagTable} t ON ttr.parent_id = t.id
    ),
    pre_aggregated_hierarchy AS (
      SELECT 
        root_id,
        JSONB_AGG(DISTINCT JSONB_BUILD_OBJECT(
          'title', tag_title,
          'type', tag_type
        )) AS hierarchy_types,
        MAX(sort_order) AS sort_order
      FROM tag_hierarchy 
      WHERE tag_type IN ('topic', 'domain', 'category')
      GROUP BY root_id
    )
    SELECT ${columns.join(',\n')}
    FROM ${userStarredTable} AS us
    LEFT JOIN ${userNoteTable} AS un ON un.user_id = us.user_id AND un.tag_id = us.tag_id
    INNER JOIN 
            "user" AS u
            ON us.user_id = u.id
    INNER JOIN ${tagTable} AS t ON us.tag_id = t.id
    LEFT JOIN ${questionOptionTable} AS qo ON us.tag_id = qo.question_id AND qo.option_status = 'correct'
    LEFT JOIN pre_aggregated_hierarchy th_filtered ON t.id = th_filtered.root_id
    WHERE 
            ${whereClause} -- Apply the filtering here
        GROUP BY 
            th_filtered.sort_order, us.id, u.first_name, u.last_name, u.display_name, u.email, t.title, us.created_at, us.updated_at, t.hint, t.rationale, qo.option, un.tag_id, un.content, t.reference, un.id, th_filtered.sort_order, th_filtered.hierarchy_types
        ORDER BY 
            th_filtered.sort_order ASC,
            us.created_at DESC
    `;

    if(pagination && pagination.limit > 0){
      query += `
        OFFSET 
          ${pagination.skip} LIMIT ${pagination.limit}
      `
    } 

    const result = await pool.query(query, qParams);
    if(countRecords) return result.rowCount;
    return result.rows;
  }

  static async countAllUserStarredByIndex(index, value, roleType) {
    const tableName = getTableName('user_starred', roleType);
    const query = `SELECT COUNT(*) FROM "${tableName}" WHERE ${index} = $1`;
    const result = await pool.query(query, [value]);


    return result.rows[0].count;
  }

  static async getAllByFilter(filter,role, pagination=null) {
    const tableName = getTableName('user_starred', role);
    const qParams = [];
    let whereClause = '1=1';
    Object.entries(filter).forEach(([key, val], indx) => {
      whereClause += ` AND ${key} = $${indx + 1}`;
      qParams.push(val);
    });

    let query = `SELECT * FROM ${tableName} WHERE ${whereClause} ORDER BY created_at DESC`;
    if(pagination) query += ` OFFSET ${pagination.skip} LIMIT ${pagination.limit}`
    const result = await pool.query(query, qParams);
    return result.rows;
  }
}

module.exports = { UserStarredDal };

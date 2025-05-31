const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { getTableName } = require('../utils/common');
const { CONSTANTS } = require('../constant/constant');

class UserNotesDal {
  static async create(params) {
  const tableName = getTableName('user_note', params.role);
  delete params.role;
  const keys = Object.keys(params).map((key) => `"${key}"`);
  const values = Object.values(params);
  const placeholders = keys.map((_, index) => `$${index + 1}`);

  const query = `
    INSERT INTO "${tableName}" (${keys.join(', ')})
    VALUES (${placeholders.join(', ')})
    RETURNING *;
  `;
  const response = await pool.query(query, values);
  return response.rows[0];
}


  static async getByIndex(index, value, role = CONSTANTS.SRNA) {
    const tableName = getTableName('user_note', role);
    const query = `SELECT * FROM ${tableName} WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllUserNotes(index, value, pagination, filter, search,role, countRecords = false) {
     const tagTable = getTableName('tag', role);
      const userStarredTable = getTableName('user_starred', role);
      const userNoteTable = getTableName('user_note', role);
      const tagTagRelTable = getTableName('tag_tag_rel', role);
      const domain = role === CONSTANTS.CRNA ? 'category' : 'domain';
    const columns = [];
    if(countRecords) columns.push('un.user_id')
    else columns.push(
            `un.id`,
            `un.tag_id`,
            `t.title AS question_title`,
            `t.reference`,
            `t.rationale`,
            `th_filtered.hierarchy_types`,
            `CASE
              WHEN us.user_id IS NOT NULL THEN TRUE
              ELSE FALSE
            END AS is_starred`,
            `un.content AS content`,
            `COALESCE(th_filtered.sort_order, (SELECT MAX(sort_order) + 1 FROM ${tagTable} WHERE type = '${domain}')) AS sort_order`
    )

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
            -- Start with the tag for the question (without initial filtering)
            SELECT 
                t.id AS tag_id,
                t.title AS tag_title,
                t.type AS tag_type,
                t.id AS root_id,
                t.sort_order
            FROM 
                ${tagTable} t
            WHERE 
                t.id IN (SELECT un.tag_id FROM ${userNoteTable} un WHERE un.user_id = ${value})
            UNION ALL

            -- Recursively traverse the hierarchy to find all parents
            SELECT 
                t.id AS tag_id,
                t.title AS tag_title,
                t.type AS tag_type,
                th.root_id,
                t.sort_order
            FROM 
                tag_hierarchy th
            INNER JOIN 
                ${tagTagRelTable} ttr 
                ON th.tag_id = ttr.tag_id
            INNER JOIN 
                ${tagTable} t 
                ON ttr.parent_id = t.id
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
        SELECT 
            ${columns}
        FROM 
            ${userNoteTable} AS un
        LEFT JOIN ${userStarredTable} us
          ON un.user_id = us.user_id AND un.tag_id = us.tag_id
        INNER JOIN 
            "user" AS u
            ON un.user_id = u.id
        INNER JOIN 
            ${tagTable} AS t
            ON un.tag_id = t.id
        LEFT JOIN 
          pre_aggregated_hierarchy th_filtered
          ON t.id = th_filtered.root_id
        WHERE 
            ${whereClause} -- Apply the filtering here
        ORDER BY 
          th_filtered.sort_order ASC,
          un.created_at DESC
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


  static async updateById(id, array, role='srna') {
    const qParams = [id];
    const table = getTableName('user_note', role);
    let query = `UPDATE "${table}" SET`;
    array.forEach((element) => {
      query += ` ${element.column}= $${qParams.length + 1}`;
      qParams.push(element.value);
    });
   
    query += ` WHERE id = $1`;
    const result = await pool.query(query, qParams);
    return result;
  }

  static async deleteById(id, role = CONSTANTS.SRNA) {
    const table = getTableName('user_note', role);
    const result = await pool.query(
      `DELETE FROM ${table} WHERE id = $1 RETURNING *`,
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "user_note" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async getByUserIdAndTagId(params) {
    const table = getTableName("user_note",params.role);
    const query = `SELECT id, content AS note FROM ${table} WHERE user_id = $1 AND tag_id = $2`;
    const result = await pool.query(query, [params.user_id, params.tag_id]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByFilter(filter, role ,pagination=null) {
    const table = getTableName("user_note",role);
    const qParams = [];
    let whereClause = '1=1';
    Object.entries(filter).forEach(([key, val], indx) => {
      whereClause += ` AND ${key} = $${indx + 1}`;
      qParams.push(val);
    });

    let query = `SELECT * FROM ${table} WHERE ${whereClause} ORDER BY created_at DESC`;
    if(pagination) query += ` OFFSET ${pagination.skip} LIMIT ${pagination.limit}`
    const result = await pool.query(query, qParams);
    return result.rows;
  }

  static async countAllUserNotesByIndex(index, value, role) {
    const table = getTableName("user_note", role);
    const query = `SELECT COUNT(*) FROM ${table} WHERE ${index}=$1`;
    const result = await pool.query(query, [value]);

    return result.rows[0].count;
  }

}

module.exports = { UserNotesDal };

const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');

class UserTagDal {
  static async create(params) {
    let keys = Object.keys(params);
    keys = keys.map((key) => `"${key}"`);
    const values = Object.values(params);
    const query = `INSERT INTO "user_tag" (${keys.join(', ')})
        VALUES (${keys.map((_, index) => `$${index + 1}`).join(', ')})
        RETURNING *;
      `;
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "user_tag" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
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
    UPDATE "user_tag"
    SET status = $4
    WHERE tag_id = $1
      AND user_id = $2
      AND tag_type = $3
    RETURNING *;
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
          tag category ON ut.parent_id = category.id
      LEFT JOIN 
          tag topic ON ut.tag_id = topic.id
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
      SELECT *
      FROM "user_tag"
      WHERE parent_id = $1
        AND user_id = $2
        AND tag_type = $3;
    `;
    const values = [parentId, userId, tagType];
    const result = await pool.query(query, values);
    return result.rows;
  }

  static async updateAnswerCount(count, tagId, userId) {
    const query = `
    WITH RECURSIVE hierarchy AS (
      SELECT 
        ut.id, 
        ut.tag_id, 
        ut.parent_id, 
        ut.tag_type 
      FROM 
        user_tag ut 
      WHERE 
        ut.tag_id = $2 
        AND ut.user_id = $3
      UNION ALL
      SELECT 
        ut.id, 
        ut.tag_id, 
        ut.parent_id, 
        ut.tag_type 
      FROM 
        user_tag ut 
      INNER JOIN 
        hierarchy h 
      ON 
        ut.tag_id = h.parent_id
    )
    UPDATE user_tag ut
    SET user_answer_count = user_answer_count + $1
    FROM hierarchy h
    WHERE ut.id = h.id
    RETURNING ut.*;
  `;

    const values = [count, tagId, userId];
    const result = await pool.query(query, values);
    return result.rows;
  }
}

module.exports = { UserTagDal };

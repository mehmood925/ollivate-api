const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');

class QuestDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "quest" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "quest" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "quest" WHERE "${index}" = $1`;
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
    const query = `UPDATE "quest" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async deleteById(id) {
    const result = await pool.query(
      'DELETE FROM "quest" WHERE id = $1 RETURNING *',
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "quest" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async fetchDailyQuestAndStages(roleId) {
    try {
      const query = `select 
      q.id as quest_id, 
      q.title as quest_title, 
      qs.id as stage_id, 
      qs.duration, 
      qs.title as stage_title,
      qs.reward_value as stage_reward 
      from quest q inner join quest_stage qs 
      on (q.id = qs.quest_id) 
      where q.role_id = $1
      order by q.id, qs.reward_value 
    `
    const result = await pool.query(query, [roleId]);
    return result.rows;
    } catch (error) {
        throw new Error(error?.message || 'Error in fetch daily quest and stages') 
    }
  }

  static async fetchQuestIds() {
    try {
      const query = `SELECT id
      FROM quest`;
      const result = await poolClient.query(query);
      return result.rows;
    } catch (error) {
      throw new Error(error?.message || 'Error in fetchQuestIds') 
    }
  }

  static async getByFilter(params) {
    const { filter, columns=['id'], singleRecord=true } = params;
    let qParams = [];
    let whereClauses = `1=1`;
      
    Object.keys(filter).map((col, indx) => whereClauses +=` AND ${col} = $${indx + 1}`)
    if(Object.values(filter).length) qParams = [...Object.values(filter)]
  
    const query = `SELECT ${columns} FROM "quest" WHERE ${whereClauses}`;
    const response = await pool.query(query, qParams);
    return singleRecord ? response.rows[0] : response.rows;
  }
}

module.exports = { QuestDal };

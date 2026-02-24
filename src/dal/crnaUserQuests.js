const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');

class CrnaUserQuestDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "crna_user_quest" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "quest" WHERE "${index}" = $1 AND "role_id"=3`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "crna_user_quest" WHERE "${index}" = $1`;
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
    const query = `UPDATE "crna_user_quest" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async deleteById(id) {
    const result = await pool.query(
      'DELETE FROM "crna_user_quest" WHERE id = $1 RETURNING *',
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "crna_user_quest" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async getActiveQuestByQuestId(params) {
    const { userId, questId } = params;
    const currentTime = Date.now();
    const query = `SELECT * FROM "crna_user_quest" WHERE user_id = ${userId} AND quest_id = ${questId} AND assigned_on < ${currentTime} AND expires_on > ${currentTime} AND is_complete = false;`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getUsersWithActiveNonExpiringQuestById(params) {
    const { userIds, questId } = params;
    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return [];
    }

    const query = `
    SELECT * FROM "crna_user_quest"
    WHERE user_id = ANY($1)
      AND quest_id = $2
      AND is_complete = false
      AND expires_on = $3
  `;

    const values = [userIds, questId, -1];
    const result = await pool.query(query, values);

    return result.rows;
  }


  static async getActiveQuestsByUserId(params) {
    const { userId } = params;
    const currentTime = Date.now();
    const query = `
    SELECT 
    uq.id,
    uq.user_id,
    uq.quest_id,
    uq.stage_id,
    uq.reward_claimed,
    uq.assigned_on,
    uq.expires_on,
    uq.progress,
    uq.is_complete,
    uq.next_quest_id,
    uq.next_stage_id,
    uq.next_assigned_on,
    uq.next_expired_on,
    q.title,
    q.label,
    q.icon,
    qt.title AS quest_type,
    qs.title AS stage_title,
    qs.criteria AS stage_criteria,
    qs.reward_value,
    r.title AS reward_title
    FROM 
    crna_user_quest uq 
    INNER JOIN quest q on uq.quest_id = q.id
    INNER JOIN reward r on q.reward_id = r.id
    INNER JOIN quest_type qt on q.type_id = qt.id
    INNER JOIN quest_stage qs on uq.stage_id = qs.id
    WHERE uq.user_id = ${userId} AND uq.assigned_on < ${currentTime};`;

    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows;
  }

  static async getActiveQuestByQuestIdAndStageId(params) {
    const { stageId, userId, questId } = params;
    const currentTime = Date.now();
    const query = `SELECT * FROM "crna_user_quest" WHERE user_id = ${userId} AND quest_id = ${questId} AND expires_on > ${currentTime} AND is_complete = true AND stage_id = ${stageId};`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }
}

module.exports = { CrnaUserQuestDal };

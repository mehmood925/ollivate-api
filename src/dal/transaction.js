const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { logger } = require('../utils/logger');
const { getTableName } = require('../utils/common');
class TransactionDal {
  static async assignRewards(params) {
    const client = await pool.connect();
    const { rewardId, userId, rewardValue, stageId, questId, role } = params;
    try {
      logger.info(`ASSIGN REWARDS TRANSACTION =============== userId: ${userId},,, questId: ${questId},,, stageId: ${stageId},,,rewardValue: ${rewardValue}`)
      const questTable = getTableName("user_quest", role)
      await client.query('BEGIN');

      const reward = {
        reward_id: rewardId,
        user_id: userId,
        count: rewardValue,
      };
      const keys = Object.keys(reward).map((key) => `"${key}"`);
      const values = Object.values(reward);
      const placeholders = keys.map((_, index) => `$${index + 1}`);

      const rewardLogQuery =
        'INSERT INTO "reward_log" (' +
        keys.join(', ') +
        ') VALUES (' +
        placeholders.join(', ') +
        ') RETURNING *;';

      const assignRewardsQuery = `UPDATE "user"
        SET xp_achieved = xp_achieved + ${rewardValue}
        WHERE id = ${userId};`;
        logger.info(`ASSIGN REWARDS TRANSACTION =============== userId: ${userId},,, questId: ${questId},,, stageId: ${stageId},,,rewardValue: ${rewardValue},,, updating reward_claimed = true`)
        const updateUserQuestQuery = `UPDATE ${questTable}
        SET reward_claimed = true
        WHERE quest_id = ${questId} AND stage_id = ${stageId} AND user_id = ${userId};`;

      await client.query(assignRewardsQuery);
      await client.query(rewardLogQuery, values);
      await client.query(updateUserQuestQuery);

      await client.query('COMMIT');
      return true;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.info(`Rewards failed for user userId ${userId}`);
      logger.error(error.message);
      throw new CustomError(ERROR_CODES.COULD_NOT_SAVE_DATA_IN_DB);
    } finally {
      client.release();
    }
  }

  static async resetUserQuest(params) {
    const { quest, updatedQuest } = params;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const keys = Object.keys(quest).map((key) => `"${key}"`);
      const values = Object.values(quest);
      const placeholders = keys.map((_, index) => `$${index + 1}`);

      const questHistoryQuery =
        'INSERT INTO "user_quest_history" (' +
        keys.join(', ') +
        ') VALUES (' +
        placeholders.join(', ') +
        ') RETURNING *;';
     
        const updateUserQuestQuery = `
        UPDATE "user_quest"
        SET 
        quest_id = ${updatedQuest.next_quest_id},
        stage_id = ${updatedQuest.next_stage_id},
        assigned_on = ${updatedQuest.next_assigned_on},
        expires_on = ${updatedQuest.next_expired_on},
        progress = 0,
        is_complete = false,
        reward_claimed = false,
        next_quest_id = ${updatedQuest.next_quest_id},
        next_stage_id = ${updatedQuest.next_stage_id},
        next_assigned_on = ${updatedQuest.next_assigned_on},
        next_expired_on = ${updatedQuest.next_expired_on}
        WHERE 
        id = ${updatedQuest.id};`;
      await client.query(questHistoryQuery, values);
      await client.query(updateUserQuestQuery);

      await client.query('COMMIT');
      return true;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.info(`Rewards failed for user userId`);
      logger.error(error.message);
      throw new CustomError(ERROR_CODES.COULD_NOT_SAVE_DATA_IN_DB);
    } finally {
      client.release();
    }
  }
}

module.exports = { TransactionDal };

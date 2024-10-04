const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { logger } = require('../utils/logger');
class TransactionDal {
  static async assignRewards(params) {
    const client = await pool.connect();
    try {
      const { rewardId, userId, rewardValue, stageId, questId } = params;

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

      const updateUserQuestQuery = `UPDATE "user_quest"
        SET reward_claimed = true
        WHERE quest_id = ${questId} AND stage_id = ${stageId};`;

      await client.query(assignRewardsQuery);
      await client.query(rewardLogQuery, values);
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

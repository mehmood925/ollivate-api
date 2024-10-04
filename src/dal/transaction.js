const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { logger } = require('../utils/logger');
class TransactionDal {
  static async assignRewardsAndUpdateQuestProgress(params) {
    const {
      // rewardTitle,
      // rewardId,
      userId,
      rewardCount,
      questProgress,
      userQuestId,
    } = params;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // const reward = {
      //   reward_id: rewardId,
      //   user_id: userId,
      //   count: rewardCount,
      // };
      const updateUserQuestQuery = `UPDATE "user_quest"
      SET progress = ${questProgress}, is_complete = true
      WHERE id = ${userQuestId};`;

      // const keys = Object.keys(reward).map((key) => `"${key}"`);
      // const values = Object.values(reward);
      // const placeholders = keys.map((_, index) => `$${index + 1}`);

      // const rewardLogQuery =
      //   'INSERT INTO "reward_log" (' +
      //   keys.join(', ') +
      //   ') VALUES (' +
      //   placeholders.join(', ') +
      //   ') RETURNING *;';

      // const assignRewardsQuery = `UPDATE "user"
      //   SET xp_achieved = xp_achieved + ${rewardCount}
      //   WHERE id = ${userId};`;

      await client.query(updateUserQuestQuery);
      // await client.query(assignRewardsQuery);
      // await client.query(rewardLogQuery, values);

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

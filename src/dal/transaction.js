const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { logger } = require('../utils/logger');
class TransactionDal {
  static async assignRewardsAndUpdateQuestProgress(params) {
    const {
      rewardTitle,
      userId,
      rewardCount,
      questProgress,
      isComplete,
      userQuestId,
    } = params;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const updateUserQuestQuery = `UPDATE "user_quest"
      SET progress = ${questProgress}, status = ${isComplete}
      WHERE id = ${userQuestId};`;

      const keys = Object.keys(params).map((key) => `"${key}"`);
      const values = Object.values(params);
      const placeholders = tagKeys.map((_, index) => `$${index + 1}`);

      const rewardLogQuery =
        'INSERT INTO "reward" (' +
        keys.join(', ') +
        ') VALUES (' +
        placeholders.join(', ') +
        ') RETURNING *;';

      const assignRewardsQuery = `UPDATE "user"
        SET xp_achieved = xp_achieved + ${rewardCount}
        WHERE id = ${userId};`;
      console.log({ updateUserQuestQuery });
      console.log({ assignRewardsQuery });
      console.log({ rewardLogQuery });
      console.log({ values });

      await client.query(updateUserQuestQuery);
      await client.query(assignRewardsQuery);
      await client.query(rewardLogQuery, values);

      await client.query('COMMIT');
      return tag;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.info(`Rewards failed for user `, userId);
      logger.error(error);
      throw new CustomError(ERROR_CODES.COULD_NOT_SAVE_DATA_IN_DB);
    } finally {
      client.release();
    }
  }
}

module.exports = { TransactionDal };

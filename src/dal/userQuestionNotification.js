const pool = require('../utils/database');
const moment = require('moment-timezone');

class UserQuestionNotificationDal {
  /**
   * Insert daily question notification data for a user
   * @param {number} userId
   * @param {string} timezone (optional, defaults to UTC)
   */
  static async insertInitialNotification(userId, timezone = 'UTC') {
    const today = moment().tz(timezone).format('YYYY-MM-DD');
    const nextNotificationTime = moment()
      .tz(timezone)
      .add(1, 'day')
      .set({ hour: 9, minute: 0, second: 0, millisecond: 0 })
      .utc()
      .format('YYYY-MM-DD HH:mm:ss');
    await pool.query(
      `INSERT INTO user_question_notification 
        (user_id, last_notification_date, next_notification_time, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())`,
      [userId, today, nextNotificationTime]
    );
  }
}

module.exports = UserQuestionNotificationDal; 
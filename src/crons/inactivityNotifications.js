const cron = require('node-cron');
const { inactivityNotifications } = require('../utils/inactivityNotifications');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { logger } = require('../utils/logger');

class InactivityNotifications {
  static processInactivityNotifications() {
    cron.schedule('*/1 * * * *', async () => {
      try {
        logger.info('INAVTIVITY NOTIFICATIONS CRON JOB EXECUTED');
        inactivityNotifications();
      } catch (error) {
        logger.error(error.message);
        throw new CustomError(ERROR_CODES.INACTIVITY_NOTIFICATION_CRON_ERROR);
      }
    });
  }
}

module.exports = { InactivityNotifications };

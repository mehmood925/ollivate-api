const cron = require('node-cron');
const { inactivityNotifications } = require('../utils/inactivityNotifications');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { logger } = require('../utils/logger');

class InactivityNotifications {
  static processInactivityNotifications() {
    cron.schedule('0 * * * *', async () => {
      try {
        logger.info('INAVTIVITY NOTIFICATIONS CRON JOB STARTED AT ', new Date());
        inactivityNotifications();
        logger.info('INAVTIVITY NOTIFICATIONS CRON JOB COMPLETED');
      } catch (error) {
        logger.error(error.message);
        throw new CustomError(ERROR_CODES.INACTIVITY_NOTIFICATION_CRON_ERROR);
      }
    });
  }
}

module.exports = { InactivityNotifications };

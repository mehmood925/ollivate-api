const cron = require('node-cron');
const { inactivityNotifications } = require('../utils/inactivityNotifications');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
require('../utils/logger');

class InactivityNotifications {
  static processInactivityNotifications() {
    cron.schedule('0 * * * *', async () => {
      try {
        console.log('INAVTIVITY NOTIFICATIONS CRON JOB EXECUTED');
        inactivityNotifications();
      } catch (error) {
        console.log(` ======== ERROR IN PROCESSING INAVTIVITY NOTIFICATIONS ${error.message} ==============`);
        throw new CustomError(ERROR_CODES.INACTIVITY_NOTIFICATION_CRON_ERROR);
      }
    });
  }
}

module.exports = { InactivityNotifications };

const cron = require('node-cron');
const CustomError = require('../../utils/error');
const ERROR_CODES = require('../../constant/error-messages');
const { logger } = require('../../utils/logger');
const fetchPendingCeSubmissions = require('./tasks/fetchPendingCeSubmissions');
const processCeSubmissions = require('./tasks/processCeSubmissions');

class CeSubmissionCron {
  static async scheduleCeSubmissionProcessing() {
    cron.schedule('*/15 * * * *', async () => {
      try {
        logger.info('CE SUBMISSION CRON JOB EXECUTED');
        const pendingSubmissions = await fetchPendingCeSubmissions();
        for (const [userId, submissions] of Object.entries(pendingSubmissions)) {
          await processCeSubmissions(userId, submissions);
        }
      } catch (error) {
        logger.error('Error in CE Submission Cron:', error.message);
        throw new CustomError(ERROR_CODES.CE_SUBMISSION.message);
      }
    });
  }
}

module.exports = { CeSubmissionCron };

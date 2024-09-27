const cron = require('node-cron');
const { DashboardService } = require('../service/dashboard');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { logger } = require('../utils/logger');

class DashboardCron {
  static async updateDashboardData() {
    cron.schedule('*/15 * * * *', async () => {
      try {
        logger.info('CRON JOB STARTED AT ', new Date());
        const result = await DashboardService.questionStatisticsCron();
        logger.info({ updated_records: result.length });
        logger.info('CRON JOB COMPLETED AT ', new Date());
      } catch (error) {
        logger.error('CRON JOB ERROR ', error);
        throw new CustomError(ERROR_CODES.DASHBOARD_CRON_ERROR);
      }
    });
  }
}

module.exports = { DashboardCron };

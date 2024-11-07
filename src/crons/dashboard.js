const cron = require('node-cron');
const { DashboardService } = require('../service/dashboard');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
require('../utils/logger');

class DashboardCron {
  static async updateDashboardData() {
    cron.schedule('*/30 * * * *', async () => {
      try {
        console.log('CRON JOB STARTED');
        const result = await DashboardService.questionStatisticsCron();
        console.log(`updated_records length ${result.length}`);
        console.log('CRON JOB COMPLETED');
      } catch (error) {
        console.log(error.message);
        throw new CustomError(ERROR_CODES.DASHBOARD_CRON_ERROR);
      }
    });
  }
}

module.exports = { DashboardCron };

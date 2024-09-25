const cron = require('node-cron');
const { DashboardService } = require('../service/dashboard');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');

class DashboardCron {
  static async updateDashboardData() {
    cron.schedule('*/15 * * * *', async () => {
      try {
        console.info('CRON JOB STARTED AT ', new Date());
        // const result = await DashboardService.questionStatisticsCron();
        // console.info({ updated_records: result.length });
        console.info('CRON JOB COMPLETED AT ', new Date());
      } catch (error) {
        console.log("CRON JOB ERROR ", error)
        throw new CustomError(ERROR_CODES.DASHBOARD_CRON_ERROR);
      }
    });
  }
}

module.exports = { DashboardCron };

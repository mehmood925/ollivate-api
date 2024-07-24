require('dotenv').config();
const { CONSTANTS } = require('../constant/constant');
const { TagDal } = require('../dal/tag');
const { UserDal } = require('../dal/user');
const { UserQuestionTimelineDal } = require('../dal/userQuestionTimeline');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');

class DashboardService {
  static async userCount() {
    const userCount = await UserDal.getCountByType({ role: CONSTANTS.USER });
    const crnaCount = await UserDal.getCountByType({ role: CONSTANTS.CRNA });
    return { userCount, crnaCount };
  }

  static async userBreakdown() {
    const allUserCount = await UserDal.getAllUserCount();
    const currentDate = new Date();
    const pastDate = new Date();
    pastDate.setDate(currentDate.getDate() - 30);
    const formattedDate = `${pastDate.getFullYear()}-${('0' + (pastDate.getMonth() + 1)).slice(-2)}-${('0' + pastDate.getDate()).slice(-2)}`;
    const newUserCount = await UserDal.getNewUserCount(formattedDate);
    const oldUserCount = allUserCount - newUserCount;
    return { newUserCount, oldUserCount };
  }

  static async questionStats(params) {
    const { domainId } = params;
    const monthlyRanges = this.getLastTwelveMonths();
    let response;
    if (domainId) {
      const domain = await TagDal.getByIndex('id', domainId);
      if (domain.type !== CONSTANTS.DOMAIN)
        throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
      response = await Promise.all(
        monthlyRanges.map(async (range) => {
          const data =
            await UserQuestionTimelineDal.generateReportQueryWithDomainId({
              domainId,
              range,
            });
          return { month: range.month, ...this.processStatusData(data) };
        }),
      );
    } else {
      response = await Promise.all(
        monthlyRanges.map(async (range) => {
          const data =
            await UserQuestionTimelineDal.generateReportQueryWithoutDomainId({
              range,
            });
          return { month: range.month, ...this.processStatusData(data) };
        }),
      );
    }
    return { response };
  }

  static async questionStatistics(params) {
    const { domainId } = params;
    const monthlyRanges = this.getLastTwelveMonths();
    let response;
    if (domainId) {
      const domain = await TagDal.getByIndex('id', domainId);
      if (domain.type !== CONSTANTS.DOMAIN)
        throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
      response = await Promise.all(
        monthlyRanges.map(async (range) => {
          const data =
            await UserQuestionTimelineDal.generateReportQueryWithDomainId({
              domainId,
              range,
            });
          return { month: range.month, ...this.processStatusData(data) };
        }),
      );
    } else {
      response = await Promise.all(
        monthlyRanges.map(async (range) => {
          const data =
            await UserQuestionTimelineDal.generateReportQueryWithoutDomainId({
              range,
            });
          return { month: range.month, ...this.processStatusData(data) };
        }),
      );
    }
    return { response };
  }

  static getLastTwelveMonths() {
    let result = [];
    let today = new Date();
    let currentYear = today.getFullYear();
    let currentMonth = today.getMonth();

    for (let i = 0; i < 12; i++) {
      let startMonth = currentMonth - i;
      let year = currentYear;

      if (startMonth < 0) {
        startMonth += 12;
        year -= 1;
      }

      let startDate = new Date(year, startMonth, 2);
      let endDate;
      if (i === 0) {
        let tomorrow = new Date(today);
        endDate = tomorrow;
        endDate.setDate(tomorrow.getDate() + 1);
      } else {
        endDate = new Date(year, startMonth + 1, 2);
      }

      result.push({
        month: startDate.toLocaleString('default', { month: 'short' }),
        startDate: startDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0],
      });
    }

    return result;
  }

  static processStatusData(data) {
    let result = {
      total: 0,
      correct: 0,
      incorrect: 0,
    };
    let uniqueIds = new Set();
    let statusCountMap = new Map();
    data.forEach((item) => {
      let id = item.id;
      let status = item.status;
      if (!uniqueIds.has(id)) {
        uniqueIds.add(id);
        result.total++;
      }
      if (!statusCountMap.has(id)) {
        statusCountMap.set(id, { correct: 0, incorrect: 0 });
      }

      let count = statusCountMap.get(id);
      if (status === 'correct') {
        count.correct++;
      } else {
        count.incorrect++;
      }
      statusCountMap.set(id, count);
    });
    statusCountMap.forEach((count) => {
      result.correct += count.correct;
      result.incorrect += count.incorrect;
    });
    return result;
  }
}
module.exports = { DashboardService };

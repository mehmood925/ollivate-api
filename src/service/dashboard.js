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
    const { page, limit, filters } = params;
    const { name, categoryId, sortBy, sortByTime } = filters;
    if (categoryId)
      await Promise.all(
        categoryId.map(async (id) => {
          const category = await TagDal.getCategoryById(id);
          if (!category) throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
        }),
      );
    let response;
    let totalCount;
    if (!categoryId) {
      totalCount = await TagDal.countQuestionStatisticsQueryWithoutCategory({
        name,
      });
      response = await TagDal.generateQuestionStatisticsQueryWithoutCategory({
        page,
        limit,
        name,
        sortBy,
        sortByTime,
      });
    } else {
      totalCount = await TagDal.countQuestionStatisticsQueryWithCategory({
        name,
        categoryId,
      });
      response = await TagDal.generateQuestionStatisticsQueryWithCategory({
        page,
        limit,
        name,
        categoryId,
        sortBy,
        sortByTime,
      });
    }
    response.map((question) => {
      if (question.total_attempts > 0) {
        question.correct_attempts_percentage = (
          (question.correct_attempts / question.total_attempts) *
          100
        ).toFixed(2);
        question.incorrect_attempts_percentage = (
          (question.incorrect_attempts / question.total_attempts) *
          100
        ).toFixed(2);
        question.option_1_percentage = (
          (question.option_1_count / question.total_attempts) *
          100
        ).toFixed(2);
        question.option_2_percentage = (
          (question.option_2_count / question.total_attempts) *
          100
        ).toFixed(2);
        question.option_3_percentage = (
          (question.option_3_count / question.total_attempts) *
          100
        ).toFixed(2);
        question.option_4_percentage = (
          (question.option_4_count / question.total_attempts) *
          100
        ).toFixed(2);
        question.hint_percantage = (
          (question.hint_count / question.total_attempts) *
          100
        ).toFixed(2);
        question.avg_time_spent = Math.ceil(
          question.total_time_spent / question.total_attempts,
        );
      } else {
        question.correct_attempts_percentage = 0;
        question.incorrect_attempts_percentage = 0;
        question.option_1_percentage = 0;
        question.option_2_percentage = 0;
        question.option_3_percentage = 0;
        question.option_4_percentage = 0;
        question.hint_percantage = 0;
        question.avg_time_spent = 0;
      }
      question.report_count *= 1;
      delete question.parent_id;
      delete question.total_attempts;
      delete question.correct_attempts;
      delete question.incorrect_attempts;
      delete question.option_1_count;
      delete question.option_2_count;
      delete question.option_3_count;
      delete question.option_4_count;
      delete question.hint_count;
      delete question.total_time_spent;
      return true;
    });
    return {
      row_count: response.length,
      total_row_count: totalCount,
      rows: response,
    };
  }

  static getLastTwelveMonths() {
    const result = [];
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth();

    for (let i = 0; i < 12; i++) {
      let startMonth = currentMonth - i;
      let year = currentYear;

      if (startMonth < 0) {
        startMonth += 12;
        year -= 1;
      }

      const startDate = new Date(year, startMonth, 2);
      let endDate;
      if (i === 0) {
        const tomorrow = new Date(today);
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
    const result = {
      total: 0,
      correct: 0,
      incorrect: 0,
    };
    const uniqueIds = new Set();
    const statusCountMap = new Map();
    data.forEach((item) => {
      const { id } = item;
      const { status } = item;
      if (!uniqueIds.has(id)) {
        uniqueIds.add(id);
        result.total++;
      }
      if (!statusCountMap.has(id)) {
        statusCountMap.set(id, { correct: 0, incorrect: 0 });
      }

      const count = statusCountMap.get(id);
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

  static async dropdownCategories(params) {
    const categories = await TagDal.getCategoriesForDropdown(params);
    return categories;
    
  }
}
module.exports = { DashboardService };

require('dotenv').config();
const { CONSTANTS } = require('../constant/constant');
const { TagDal } = require('../dal/tag');
const { UserDal } = require('../dal/user');
const { UserQuestionTimelineDal } = require('../dal/userQuestionTimeline');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const {
  DashboardQuestionStatisticsDal,
  CRNADashboardQuestionStatisticsDal,
} = require('../dal');
const { CrnaTagDal, CrnaUserQuestionTimelineDal } = require('../dal');

class DashboardService {
  static async userCount() {
    const userCount = await UserDal.getCountByType({ role: CONSTANTS.ROLE_SRNA });
    const crnaCount = await UserDal.getCountByType({ role: CONSTANTS.ROLE_CRNA });
    return { userCount, crnaCount };
  }

  static async userBreakdown(params) {
    const { role } = params;
    const allUserCount = await UserDal.getCountByType({ role });
    const currentDate = new Date();
    const pastDate = new Date();
    pastDate.setDate(currentDate.getDate() - 30);
    const formattedDate = `${pastDate.getFullYear()}-${('0' + (pastDate.getMonth() + 1)).slice(-2)}-${('0' + pastDate.getDate()).slice(-2)}`;
    const newUserCount = await UserDal.getNewUserCount({date: formattedDate, role});
    const oldUserCount = allUserCount - newUserCount;
    return { newUserCount, oldUserCount };
  }

  static async questionStatsSRNA(params) {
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
              domain: domain.title,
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

  static async questionStatsCRNA(params) {
    const { categoryId } = params;
    const monthlyRanges = this.getLastTwelveMonths();
    let response;
    if (categoryId) {
      const category = await CrnaTagDal.getByIndex('id', categoryId);
      if (category.type !== CONSTANTS.CATEGORY)
        throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
      response = await Promise.all(
        monthlyRanges.map(async (range) => {
          const data =
            await CrnaUserQuestionTimelineDal.generateReportQueryWithCategoryId({
              category: category.title,
              range,
            });
            return { month: range.month, ...this.processStatusData(data) };
        }),
      );
    } else {
      response = await Promise.all(
        monthlyRanges.map(async (range) => {
          const data =
            await CrnaUserQuestionTimelineDal.generateReportQueryWithoutCategoryId({
              range,
            });
          return { month: range.month, ...this.processStatusData(data) };
        }),
      );
    }
    return { response };
  }

  static async questionStatisticsSRNA(params) {
    const query =
      await DashboardQuestionStatisticsDal.generateQuestionStatisticsQuery(
        params,
      );
    const result = await DashboardQuestionStatisticsDal.fetchByQuery(query);
    return result;
  }

  static async questionStatisticsCRNA(params) {
    const query =
      await CRNADashboardQuestionStatisticsDal.generateQuestionStatisticsQuery(
        params,
      );
    const result = await CRNADashboardQuestionStatisticsDal.fetchByQuery(query);
    return result;
  }

  static async questionStatisticsCron() {
    const response = await TagDal.prepareQuestionStatisticsDashboardData();
    response.sort((a, b) => a.id - b.id);
    await Promise.all(
      response.map(async (question) => {
        try {
          const category = await TagDal.getCategoryByName(
            question.category_title,
          );
          question.category_id = category.id;
          const qtn = await DashboardQuestionStatisticsDal.getByIndex(
            'question_id',
            question.id,
          );
          if (!qtn) {
            question.question_id = question.id;
            delete question.id;
            await DashboardQuestionStatisticsDal.create(question);
          } else {
            delete question.id;
            const columns = Object.keys(question);
            let values = Object.values(question);
            values = values.map((index) => this.sanitizeInput(index));
            await DashboardQuestionStatisticsDal.updateById(
              qtn.id,
              columns,
              values,
            );
          }
        } catch (error) {
          console.log(error.message);
        }
      }),
    );
    return { length: response.length, response };
  }

  static sanitizeInput(input) {
    const specialCharactersPattern = /[^a-zA-Z0-9 _\-.,=+`]/;
    if (specialCharactersPattern.test(input)) {
      const allowedCharactersPattern = /[^a-zA-Z0-9 _\-.,`]/g;
      const cleanedString = input.replace(allowedCharactersPattern, '');
      return cleanedString;
    }
    return input;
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

  static async dropdownCategories() {
    const categories = await TagDal.getCategoriesForDropdown();
    return categories;
  }
  static async dropdownCategoriesCrna() {
    const categories = await CrnaTagDal.getCategoriesForDropdown();
    return categories;
  }
  
}
module.exports = { DashboardService };

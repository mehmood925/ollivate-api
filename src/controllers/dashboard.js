const { DashboardService } = require('../service/dashboard');
const { responseHandler } = require('../utils/response');

class DashboardController {
  static async userCount(req, res, next) {
    try {
      const result = await DashboardService.userCount();
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async userBreakdown(req, res, next) {
    try {
      const result = await DashboardService.userBreakdown();
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async questionStats(req, res, next) {
    try {
      const result = await DashboardService.questionStats({
        domainId: req.query.domainId,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async questionStatistics(req, res, next) {
    try {
      const result = await DashboardService.questionStatistics(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async dropdownCategories(req, res, next) {
    try {
      const result = await DashboardService.dropdownCategories(req.query);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      console.log({error})
      return next(error);
    }
  }
}

module.exports = { DashboardController };

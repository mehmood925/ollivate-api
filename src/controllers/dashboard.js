const { CONSTANTS } = require('../constant/constant');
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
      const result = await DashboardService.userBreakdown({ role: req.query.role});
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
      const { role, domainId, categoryId } = req.query;
      let result;
      if (role === CONSTANTS.ROLE_SRNA) {
        result = await DashboardService.questionStatsSRNA({
          domainId,
        });
      } else {
        result = await DashboardService.questionStatsCRNA({
          categoryId,
        });  
      }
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
      const { role } = req.body.filters;
      let result;
      if (role === CONSTANTS.ROLE_SRNA) {
        result = await DashboardService.questionStatisticsSRNA(req.body);
      } else {
        result = await DashboardService.questionStatisticsCRNA(req.body);
      }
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
      const targetRole = req.query;
      let result;
      if(targetRole.role === CONSTANTS.SRNA){
         result = await DashboardService.dropdownCategories();
      }
      else {
        result = await DashboardService.dropdownCategoriesCrna();
      }
      
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { DashboardController };

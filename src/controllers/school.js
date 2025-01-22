const { SchoolService } = require('../service/school');
const { responseHandler } = require('../utils/response');

class SchoolControllerController {
  static async listSchools(req, res, next) {
    try {
      const result = await SchoolService.listSchools({});
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async saveSchool(req, res, next) {
    try {
      const result = await SchoolService.saveSchool(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { SchoolControllerController };
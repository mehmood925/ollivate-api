const AanaService = require('../service/aana');

class AanaController {
  static async verfiyAanaMember(req, res, next) {
    try {
      const params = req.body;
      const result = await AanaService.verfiyAanaMember(params);
      return responseHandler({
        response: res,
        code: 200,
        result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async submitReport(req, res, next) {
    try {
      const params = req.body;
      const result = await AanaService.submitReport(params);
      return responseHandler({
        response: res,
        code: 200,
        result,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = { AanaController };

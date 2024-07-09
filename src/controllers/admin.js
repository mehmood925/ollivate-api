const { AdminService } = require('../service/admin');
const { responseHandler } = require('../utils/response');

class AdminController {
  static async login(req, res, next) {
    try {
      const result = await AdminService.login(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { AdminController };

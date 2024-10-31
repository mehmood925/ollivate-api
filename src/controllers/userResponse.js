const { UserResponseService } = require('../service/userResponse');
const { responseHandler } = require('../utils/response');

class UserResponseController {
  static async saveUserResponse(req, res, next) {
    try {
      req.body.user = req.headers.loggedUser;
      const result = await UserResponseService.saveUserResponse(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { UserResponseController };

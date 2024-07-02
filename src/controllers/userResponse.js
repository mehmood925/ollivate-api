const { UserResponseService } = require('../service/userResponse');
const { responseHandler } = require('../utils/response');

class UserResponseController {
  static async saveUserResponse(req, res, next) {
    try {
      const result = await UserResponseService.saveUserResponse(
        req.body,
        req.headers.loggedUser,
      );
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

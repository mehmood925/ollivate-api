const { UserTagService } = require('../service/userTag');
const { responseHandler } = require('../utils/response');

class UserTagController {
  static async saveUserTag(req, res, next) {
    try {
      const result = await UserTagService.saveUserDomain({
        user: req.headers.loggedUser,
        data: req.body,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listCourseCatalog(req, res, next) {
    try {
      const result = await UserTagService.listCourseCatalog(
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

module.exports = { UserTagController };

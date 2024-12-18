
const { UserStarredService } = require('../service/userStarred');
const { responseHandler } = require('../utils/response');

class UserStarredController {
  static async starQuestion(req, res, next) {
    try {
      const loggedUser = req.headers.loggedUser;
      const result = await UserStarredService.starQuestion({ ...req.body, user_id: loggedUser.id });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { UserStarredController };

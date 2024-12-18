
const { UserNotesService } = require('../service/userNotes');
const { responseHandler } = require('../utils/response');

class UserNotesController {
  static async saveUserNotes(req, res, next) {
    try {
      const loggedUser = req.headers.loggedUser;
      const result = await UserNotesService.saveUserNotes({ ...req.body, user_id: loggedUser.id });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { UserNotesController };


const { UserStarredService } = require('../service/userStarred');
const { createPagination } = require('../utils/common');
const { responseHandler } = require('../utils/response');

class UserStarredController {
  static async starQuestion(req, res, next) {
    try {
      const { headers, body } = req;
      const loggedUser = headers.loggedUser;
      let result = null;

      if(body.isStarred) result = await UserStarredService.starQuestion({ tag_id: body.tag_id, user_id: loggedUser.id });
      if(!body.isStarred) result = await UserStarredService.unStarQuestion({ tag_id: body.tag_id, user_id: loggedUser.id });

      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getAllUserStarred(req, res, next) {
    try {
      const { headers, query }  = req;
      const { page, limit, filter, search } = query;
      const skip = (page -1) * limit;
      const loggedUser = headers.loggedUser;
      const starredQuestions = await UserStarredService.getAllUserStarred({ index: 'us.user_id', value: loggedUser.id, skip, limit, search, filter });
      const totalRecords = await UserStarredService.getAllUserStarredCount({ index: 'us.user_id', value: loggedUser.id, skip: 0, limit: 0, search, filter })
      const pagination = createPagination(page, totalRecords, limit);

      return responseHandler({
        response: res,
        result:{
          starredQuestions,
          pagination
        }
      });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteUserStarred(req, res, next) {
    try {
      const { params }  = req;
  
      const result = await UserStarredService.deleteUserStarred(params);
      return responseHandler({
        response: res,
        result
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { UserStarredController };

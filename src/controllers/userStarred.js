
const errorMessages = require('../constant/error-messages');
const { UserStarredService } = require('../service/userStarred');
const { getUserStarCount, getUserStarRemainingCount, getUserNotesCount, getUserNotesRemainingCount } = require('../utils/authorization');
const { createPagination } = require('../utils/common');
const CustomError = require('../utils/error');
const { responseHandler } = require('../utils/response');
const { canUserStarredMoreQuestion } = require('../utils/userSubscription');

class UserStarredController {
  static async starQuestion(req, res, next) {
    try {
      const { headers, body } = req;
      const loggedUser = headers.loggedUser;
      let result = null;

      if(body.isStarred) {
        if(!await canUserStarredMoreQuestion(loggedUser.id, loggedUser.subscription_id)) throw new CustomError(errorMessages.CANT_STAR_MORE_QUESTIONS_UPGRADE_SUBSCRIPTION)
        result = await UserStarredService.starQuestion({ tag_id: body.tag_id, user_id: loggedUser.id });
      }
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
      const starCount = await getUserStarCount(loggedUser.id)
      const starRemainingCount = await getUserStarRemainingCount(loggedUser.id)
      const noteCount = await getUserNotesCount(loggedUser.id)
      const notesRemainingCount = await getUserNotesRemainingCount(loggedUser.id)

      return responseHandler({
        response: res,
        result:{
          starredQuestions,
          pagination,
          starCount: parseInt(starCount),
          starRemainingCount,
          noteCount: parseInt(noteCount),
          notesRemainingCount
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

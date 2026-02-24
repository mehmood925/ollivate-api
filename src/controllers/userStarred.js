
const { CONSTANTS } = require('../constant/constant');
const errorMessages = require('../constant/error-messages');
const { UserDal, RoleDal } = require('../dal');
const { UserStarredService } = require('../service/userStarred');
const { getUserStarCount, getUserStarRemainingCount, getUserNotesCount, getUserNotesRemainingCount } = require('../utils/authorization');
const { createPagination } = require('../utils/common');
const CustomError = require('../utils/error');
const { responseHandler } = require('../utils/response');
const { canUserStarredMoreQuestion, hasUserPremiumSubscription } = require('../utils/userSubscription');

class UserStarredController {
  static async starQuestion(req, res, next) {
    try {
      const { headers, body } = req;
      const loggedUser = headers.loggedUser;
      let result = null;
      const roleType = loggedUser.role_title === CONSTANTS.CRNA ? CONSTANTS.CRNA : CONSTANTS.SRNA;
      if(body.isStarred) {
        if(!await canUserStarredMoreQuestion(loggedUser.id, loggedUser.subscription_id, roleType)) throw new CustomError(errorMessages.CANT_STAR_MORE_QUESTIONS_UPGRADE_SUBSCRIPTION)
        const isTagQuestion = await UserStarredService.isTagQuestion(body, roleType);
        if(!isTagQuestion) throw new CustomError(errorMessages.WRONG_QUESTION_ID);
        const alreadyStared = await UserStarredService.alreadyStared({ tag_id: body.tag_id, user_id: loggedUser.id }, roleType);
        if(alreadyStared) throw new CustomError(errorMessages.QUESTION_ALREADY_STARRED)
        result = await UserStarredService.starQuestion({ tag_id: body.tag_id, user_id: loggedUser.id, role:roleType });
      }
      if(!body.isStarred) result = await UserStarredService.unStarQuestion({ tag_id: body.tag_id, user_id: loggedUser.id, role:roleType });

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
      const role = loggedUser.role_title
      const freeUserStarredQuestionsIds = [];
      if(!await hasUserPremiumSubscription(loggedUser.subscription_id) ){
        const freeUserAllowedStar = await UserStarredService.getAllByFilter({ filter: { user_id: loggedUser.id  }, pagination: { skip: 0, limit: CONSTANTS.FREE_USER_STARRED_LIMIT }, role});
        for(const item of freeUserAllowedStar){
          freeUserStarredQuestionsIds.push(item.id);
        }
      }
      let starredQuestions = await UserStarredService.getAllUserStarred({ index: 'us.user_id', value: loggedUser.id, skip, limit, search, filter, role });
      starredQuestions = starredQuestions.map(item => {
        let is_disable = false;
        if(freeUserStarredQuestionsIds.length) is_disable = (!freeUserStarredQuestionsIds.includes(item.id) && role !== CONSTANTS.CRNA)

        return {
          ...item,
          is_disable
        };
      })

      const totalRecords = await UserStarredService.getAllUserStarredCount({ index: 'us.user_id', value: loggedUser.id, skip: 0, limit: 0, search, filter,role })
      const pagination = createPagination(page, totalRecords, limit);
      const starCount = await getUserStarCount(loggedUser.id, role)
      const starRemainingCount = await getUserStarRemainingCount(loggedUser.id)
      const noteCount = await getUserNotesCount(loggedUser.id, role)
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
      const { params, headers: {loggedUser} }  = req;
      const role = loggedUser.role_title
      const result = await UserStarredService.deleteUserStarred(params, role);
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

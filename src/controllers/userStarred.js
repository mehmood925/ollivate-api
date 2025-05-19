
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
      let isTagQuestion = null;
      if(body.isStarred) {
        if(!await canUserStarredMoreQuestion(loggedUser.id, loggedUser.subscription_id)) throw new CustomError(errorMessages.CANT_STAR_MORE_QUESTIONS_UPGRADE_SUBSCRIPTION)
        const userRole = await UserDal.getByIndex('id', loggedUser.id);
        const crnaUser = await RoleDal.getByIndex('title', CONSTANTS.CRNA);
        if(crnaUser.id === userRole.role_id){
          isTagQuestion = await UserStarredService.isTagQuestion(body, CONSTANTS.CRNA);
        }
        else {
          isTagQuestion = await UserStarredService.isTagQuestion(body, CONSTANTS.SRNA);
        }

       
        

       
        if(!isTagQuestion) throw new CustomError(errorMessages.WRONG_QUESTION_ID);
        const alreadyStared = await UserStarredService.alreadyStared({ tag_id: body.tag_id, user_id: loggedUser.id });
        if(alreadyStared) throw new CustomError(errorMessages.QUESTION_ALREADY_STARRED)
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

      const freeUserStarredQuestionsIds = [];
      if(!await hasUserPremiumSubscription(loggedUser.subscription_id)){
        const freeUserAllowedStar = await UserStarredService.getAllByFilter({ filter: { user_id: loggedUser.id  }, pagination: { skip: 0, limit: CONSTANTS.FREE_USER_STARRED_LIMIT }});
        for(const item of freeUserAllowedStar){
          freeUserStarredQuestionsIds.push(item.id);
        }
      }

      let starredQuestions = await UserStarredService.getAllUserStarred({ index: 'us.user_id', value: loggedUser.id, skip, limit, search, filter });
      starredQuestions = starredQuestions.map(item => {
        let is_disable = false;
        if(freeUserStarredQuestionsIds.length) is_disable = !freeUserStarredQuestionsIds.includes(item.id)

        return {
          ...item,
          is_disable
        };
      })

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

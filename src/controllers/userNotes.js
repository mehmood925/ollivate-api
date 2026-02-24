
const { CONSTANTS } = require('../constant/constant');
const errorMessages = require('../constant/error-messages');
const { UserNotesService } = require('../service/userNotes');
const { getUserNotesRemainingCount, getUserNotesCount, getUserStarCount, getUserStarRemainingCount } = require('../utils/authorization');
const { createPagination } = require('../utils/common');
const CustomError = require('../utils/error');
const { responseHandler } = require('../utils/response');
const { canUserCreateMoreNote, hasUserPremiumSubscription } = require('../utils/userSubscription');

class UserNotesController {
  static async saveUserNotes(req, res, next) {
    try {
      const { headers, body } = req;
      const loggedUser = headers.loggedUser;
      const roleType = loggedUser.role_title === CONSTANTS.CRNA ? CONSTANTS.CRNA : CONSTANTS.SRNA;
      if(!await canUserCreateMoreNote(loggedUser.id, loggedUser.subscription_id, roleType)) throw new CustomError(errorMessages.CANT_ADD_MORE_NOTES_UPGRADE_SUBSCRIPTION)
      const isTagQuestion = await UserNotesService.isTagQuestion(body, roleType);
      if(!isTagQuestion) throw new CustomError(errorMessages.WRONG_QUESTION_ID);
      const noteAlreadyExists = await UserNotesService.noteAlreadyExist({ tag_id: body.tag_id, user_id: loggedUser.id,role: loggedUser.role_title });
      if(noteAlreadyExists) throw new CustomError(errorMessages.NOTE_ALREADY_EXISTS)

      const result = await UserNotesService.saveUserNotes({ ...body, user_id: loggedUser.id, role: loggedUser.role_title });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateUserNotes(req, res, next) {
    try {
      const { params, body, headers }  = req;
      body.id = params.id;
      const loggedUser = headers.loggedUser;
      const role = loggedUser.role_title === CONSTANTS.CRNA ? CONSTANTS.CRNA : CONSTANTS.SRNA;
      const userNote = await UserNotesService.getNotesByIndex({ index: 'id', value: params.id }, role);
      if(!userNote) throw new CustomError(errorMessages.NOTES_NOT_FOUND)
    
      await UserNotesService.updateUserNotes(body, role);
      return responseHandler({
        response: res,
        result: { ...userNote, ...body }
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getAllUserNotes(req, res, next) {
    try {
      const { headers, query }  = req;
      const { page, limit, filter, search } = query;
      const skip = (page -1) * limit;
      const loggedUser = headers.loggedUser;
      const role = loggedUser.role_title
      const freeUserNotesIds = [];
      if(!await hasUserPremiumSubscription(loggedUser.subscription_id) ){
        const freeUserAllowedNotes = await UserNotesService.getAllByFilter({ filter: { user_id: loggedUser.id  }, pagination: { skip: 0, limit: CONSTANTS.FREE_USER_NOTES_LIMIT }, role});
        for(const item of freeUserAllowedNotes){
          freeUserNotesIds.push(item.id);
        }
      }
     
      let notesQuestions = await UserNotesService.getAllUserNotes({ index: 'un.user_id', value: loggedUser.id, skip, limit, filter, search,role });
      notesQuestions = notesQuestions.map(item => {
        let is_disable = false;
        if(freeUserNotesIds.length) is_disable = (!freeUserNotesIds.includes(item.id) && role !== CONSTANTS.CRNA)

        return {
          ...item,
          is_disable
        };
      })
      const totalRecords = await UserNotesService.getAllUserNotesCount({ index: 'un.user_id', value: loggedUser.id, skip: 0, limit: 0, filter, search , role});
      const pagination = createPagination(page, totalRecords, limit);
      const notesRemainingCount = await getUserNotesRemainingCount(loggedUser.id)
      const notesCount = await getUserNotesCount(loggedUser.id, role)
      const starCount = await getUserStarCount(loggedUser.id, role)
      const starRemainingCount = await getUserStarRemainingCount(loggedUser.id)
      return responseHandler({
        response: res,
        result:{
          notesQuestions,
          pagination,
          notesRemainingCount,
          notesCount: parseInt(notesCount),
          starCount: parseInt(starCount),
          starRemainingCount
        }
      });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteUserNotes(req, res, next) {
    try {
      const { params, headers: {loggedUser} }  = req;
      const role = loggedUser.role_title
      await UserNotesService.deleteUserNotes(params, role);
      return responseHandler({
        response: res,
        result: null
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { UserNotesController };

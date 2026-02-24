const { CONSTANTS } = require('../constant/constant');
const errorMessages = require('../constant/error-messages');
const { CrnaTagService } = require('../service/crnaTag');
const { PackagesService } = require('../service/packages');
const { TagService } = require('../service/tag');
const {
  getUserPermissions,
  getUserNotesRemainingCount,
  getUserStarRemainingCount,
  getUnclaimedQuestsCount,
} = require('../utils/authorization');
const { getDefaultTargetRole, createPagination } = require('../utils/common');
const CustomError = require('../utils/error');
const { responseHandler } = require('../utils/response');
const { PackagesController } = require('./packages');
const { getSpacedRepetitionQuestions, getTodaySpacedRepetitionCount } = require('../utils/spaceRepitition');
const { ReviewSpacedRepititionService } = require('../service/reviewSpacedRepitition');

class TagController {
  static async tagReport(req, res, next) {
    try {
      const result = await TagService.tagReport();
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listQuestionsByLesson(req, res, next) {
    try {
      const result = await TagService.listQuestionsByLesson({
        lessonId: req.query.lessonId,
        userId: req.headers.loggedUser.id,
        roleId: req.headers.loggedUser.role_id,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listByType(req, res, next) {
    try {
      const params = req.query;
      const result = await TagService.listByType(
        params,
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

  static async listDataByParentAndType(req, res, next) {
    try {
      const result = await TagService.listDataByParentAndType({
        parentId: req.query.parentId,
        type: req.query.type,
        user: req.headers.loggedUser,
        targetRole: req.query.targetRole,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async userStats(req, res, next) {
    try {
      const user = req.headers.loggedUser;
      const result = await TagService.userStats({
        user: req.headers.loggedUser,
      });
      // get user permissions
      const userPermissions = await getUserPermissions(user.id);
      const remainingNoteCount = await getUserNotesRemainingCount(user.id);
      const remainingStarCount = await getUserStarRemainingCount(user.id);
      const unClaimedQuestsCount = await getUnclaimedQuestsCount({ user });
      const userCoins = await PackagesService.listPackages(user);
      const totalCoins = userCoins?.userPackage[0]?.ce_coins || 0;
      const todaySpacedRepetitionCount  = await getTodaySpacedRepetitionCount(
        user.id,
      );
      return responseHandler({
        response: res,
        result: {
          ...result,
          userPermissions,
          remainingNoteCount,
          remainingStarCount,
          unClaimedQuestsCount,
          totalCoins,
          todaySpacedRepetitionCount 
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  static async createDomain(req, res, next) {
    try {
      const result = await TagService.createDomain(req);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listConsoleDomains(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.listConsoleDomains(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateDomain(req, res, next) {
    try {
      const result = await TagService.updateDomain(req);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async createCategory(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const roleType = req.body.roleType;
      let result;
      if (roleType !== CONSTANTS.CRNA) {
        result = await TagService.createCategory(req.body);
      } else {
        result = await TagService.createCrnaCategory(req.body);
      }

      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listConsoleCategories(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const roleType = req.body.roleType;
      let result;
      if (roleType !== CONSTANTS.CRNA) {
        result = await TagService.listConsoleCategories(req.body);
      } else {
        result = await TagService.listConsoleCrnaCategories(req.body);
      }

      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getFilterDropdownData(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const roleType = req.query.roleType;
      let result;
      if (roleType !== CONSTANTS.CRNA) {
        result = await TagService.getFilterDropdownData({
          type: req.query.type,
        });
      } else {
        result = await TagService.getFilterDropdownDataCrna({
          type: req.query.type,
        });
      }
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateCategory(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      let result;
      if (req.body.roleType !== CONSTANTS.CRNA) {
        result = await TagService.updateCategory(req.body);
      } else {
        result = await TagService.updateCrnaCategory(req.body);
      }

      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async createTopic(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      if (req.files?.horizontal_pdf?.[0]) {
        req.body.horizontal_pdf = req.files.horizontal_pdf[0];
      }

      if (req.files?.vertical_pdf?.[0]) {
        req.body.vertical_pdf = req.files.vertical_pdf[0];
      }
      const result = await TagService.createTopic(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listConsoleTopics(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.listConsoleTopics(
        req.body,
        req.body?.roleType,
      );
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getTopicById(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.getTopicById({
        id: req.query.id,
        roleType: req.query?.roleType,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateTopic(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      if (req.files?.horizontal_pdf?.[0]) {
        req.body.horizontal_pdf = req.files.horizontal_pdf[0];
      }

      if (req.files?.vertical_pdf?.[0]) {
        req.body.vertical_pdf = req.files.vertical_pdf[0];
      }
      const result = await TagService.updateTopic(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listConsoleQuestions(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.listConsoleQuestions(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getQuestionsFilterDropdownData(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      let result;
      if(req.query.targetRole === CONSTANTS.SRNA){
          result = await TagService.getQuestionsFilterDropdownData();
      }
      else{
        result = await TagService.getQuestionsFilterDropdownDataCrna();
      }
      
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getQuestionById(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.getQuestionById(req.query);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async createQuestion(req, res, next) {
    try {
      const targetRole = getDefaultTargetRole(req.body.targetRole);
      const TargetTagService =
        targetRole === CONSTANTS.ROLE_SRNA ? TagService : CrnaTagService;
      const result = await TargetTagService.createQuestion(
        req.body,
        req.headers.loggedUser,
        req.files
      );
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async uploadQuestionIcon(req, res, next) {
    try {
      const result = await TagService.uploadQuestionIcon(req);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      console.log(error);
      return next(error);
    }
  }

  static async updateQuestionIcon(req, res, next) {
    try {
      let result;
      if (req.query.targetRole === CONSTANTS.ROLE_SRNA) {
        result = await TagService.updateQuestionIcon(req);
      } else {
        result = await CrnaTagService.updateQuestionIcon(req);
      }
      return responseHandler({
        response: res,
        result: result ?? true,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listFlaggedQuestions(req, res, next) {
    try {
      const targetRole = req.body;
      const TargetTagService = targetRole === CONSTANTS.SRNA ? TagService : CrnaTagService;
      const result = await TargetTagService.listFlaggedQuestions(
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

  static async updateQuestion(req, res, next) {
    try {
      const { headers, body, files } = req;
      const { targetRole } = body;
      /** Converting formdata string null('null') to pure null as we're having logics for pure null value */
      Object.keys(body).forEach(key => {
        if (body[key] === 'null') body[key] = null;
      });

      if(body.correctOptions && (typeof body.correctOptions === "string")) body.correctOptions = JSON.parse(body.correctOptions)
      if(body.otherOptions && (typeof body.otherOptions === "string")) body.otherOptions = JSON.parse(body.otherOptions)
      if(body.deletedCorrectOptions && (typeof body.deletedCorrectOptions === "string")) body.deletedCorrectOptions = JSON.parse(body.deletedCorrectOptions)
      if(body.deletedOtherOptions && (typeof body.deletedOtherOptions === "string")) body.deletedOtherOptions = JSON.parse(body.deletedOtherOptions)

      const TargetService = targetRole === CONSTANTS.SRNA ? TagService : CrnaTagService;
      let result = await TargetService.updateQuestion(
        body,
        headers.loggedUser,
        files
      );

      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listMapscreenHierarchy(req, res, next) {
    try {
      let result;
      if (req.headers.loggedUser.role_title === 'srna') {
        result = await TagService.listMapscreenHierarchy({
          userId: req.headers.loggedUser.id,
          domainId: req.query.domainId,
        });
        result = result.sort((a, b) => a.sort_order - b.sort_order);
      } else {
        result = await TagService.crnaListMapscreenHierarchy({
          userId: req.headers.loggedUser.id,
          categoryId: req.query.categoryId,
          topicId: req.query.topicId,
        });
        // result = result.sort((a, b) => a.id - b.id);
      }
      result.forEach(domain => {
        if (Array.isArray(domain.categories) && domain.categories.length > 0) {
          const index = domain.categories.findIndex(cat => cat.title?.toLowerCase().startsWith('start here'));
          if (index > 0) {
            const [startHere] = domain.categories.splice(index, 1);
            domain.categories.unshift(startHere);
          }
        }
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async reportQuestion(req, res, next) {
    try {
      const { body, headers, params } = req;
      body.user = headers.loggedUser;
      body.id = params.id;
      const role = headers.loggedUser.role_title;
      const isTagQuestion = await TagService.isTagQuestion(body, role);
      if (!isTagQuestion)
        throw new CustomError(errorMessages.WRONG_QUESTION_ID);
      let result = await TagService.reportQuestion(body, role);

      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listReviewQuestionsByLevel(req, res, next) {
    try {
      const result = await TagService.listReviewQuestionsByLevel({
        levelId: req.query.levelId,
        userId: req.headers.loggedUser.id,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async reviewSpacedRepetitionQuestions(req, res, next) {
    try {
      const user = req.headers.loggedUser;
      const { spacedRepititionQuestions } = await getSpacedRepetitionQuestions({
        userId: user.id,
        spacedRepititionLimit: CONSTANTS.REVIEW_SPACED_REPETITION_LIMIT,
      });
      const questions = await ReviewSpacedRepititionService.processReviewSpacedRepetitionQuestions({
        questions: spacedRepititionQuestions,
        userId: user.id,
      });
      return responseHandler({
        response: res,
        result: {
          answeredQuestions: 0,
          correctlyAnsweredQuestions: [],
          incorrectlyAnsweredQuestions: [],
          lessonXp: 0,
          notAnsweredQuestions: questions,
          progress: 0,
          totalQuestions: questions.length,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  static async tutorial(req, res, next) {
    try {
      const { loggedUser } = req.headers;
      const result = await TagService.tutorial({
        platform: req.query.platform,
        userId: loggedUser.id,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async saveTutorialProgress(req, res, next) {
    try {
      const { body, headers } = req;
      const {
        sectionTitle: title,
        sectionCompleted: is_completed,
        tourCompleted: tutorial_tour_completed,
      } = body;
      const { id: userId } = headers.loggedUser;
      const result = await TagService.saveTutorialProgress({
        title,
        is_completed,
        tutorial_tour_completed,
        userId,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteQuestionIcon(req, res, next) {
    try {
      const { query } = req;
      const result = await TagService.deleteQuestionIcon(query);
      return responseHandler({
        response: res,
        result: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getRedoLesson(req, res, next) {
    try {
      const result = await TagService.getRedoLesson({
        levelId: req.query.levelId,
        userId: req.headers.loggedUser.id,
        roleId: req.headers.loggedUser.role_id,
        
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async duplicateQuestion(req, res, next) {
    try {
      const { body, headers } = req;
      const { duplicatingFor: targetRole } = body;
      const { loggedUser } = headers
      const TargetTagService = targetRole === CONSTANTS.ROLE_SRNA ? TagService : CrnaTagService;
      const result = await TargetTagService.duplicateQuestion({ ...body, user: loggedUser });

      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateQuestion(req, res, next) {
    try {
      const { headers, body, files } = req;
      const { targetRole } = body;
      /** Converting formdata string null('null') to pure null as we're having logics for pure null value */
      Object.keys(body).forEach(key => {
        if (body[key] === 'null') body[key] = null;
      });

      if(body.correctOptions && (typeof body.correctOptions === "string")) body.correctOptions = JSON.parse(body.correctOptions)
      if(body.otherOptions && (typeof body.otherOptions === "string")) body.otherOptions = JSON.parse(body.otherOptions)
      if(body.deletedCorrectOptions && (typeof body.deletedCorrectOptions === "string")) body.deletedCorrectOptions = JSON.parse(body.deletedCorrectOptions)
      if(body.deletedOtherOptions && (typeof body.deletedOtherOptions === "string")) body.deletedOtherOptions = JSON.parse(body.deletedOtherOptions)

      const TargetService = targetRole === CONSTANTS.SRNA ? TagService : CrnaTagService;
      let result = await TargetService.updateQuestion(
        body,
        headers.loggedUser,
        files
      );

      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getQuestions(req, res, next) {
    try {
      const { query } = req;
      const {  targetRole, page, limit } = query;

      const TargetTagService = targetRole === CONSTANTS.ROLE_SRNA ? TagService : CrnaTagService;
      const { questions, totalRecords } = await TargetTagService.getQuestions(query);

      const pagination = createPagination(page, totalRecords, limit)

      return responseHandler({
        response: res,
        result:{
          questions,
          pagination
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateDuplicateQuestion(req, res, next) {
    try {
      const { headers, body, files } = req;
      const { targetRole } = body;
      /** Converting formdata string null('null') to pure null as we're having logics for pure null value */
      Object.keys(body).forEach(key => {
        if (body[key] === 'null') body[key] = null;
      });

      if(body.correctOptions && (typeof body.correctOptions === "string")) body.correctOptions = JSON.parse(body.correctOptions)
      if(body.otherOptions && (typeof body.otherOptions === "string")) body.otherOptions = JSON.parse(body.otherOptions)
      if(body.deletedCorrectOptions && (typeof body.deletedCorrectOptions === "string")) body.deletedCorrectOptions = JSON.parse(body.deletedCorrectOptions)
      if(body.deletedOtherOptions && (typeof body.deletedOtherOptions === "string")) body.deletedOtherOptions = JSON.parse(body.deletedOtherOptions)

      const TargetService = targetRole === CONSTANTS.SRNA ? TagService : CrnaTagService;
      let result = await TargetService.updateDuplicateQuestion(
        body,
        headers.loggedUser,
        files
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

module.exports = { TagController };

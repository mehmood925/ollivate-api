const { ExamSubmissionService } = require('../service/submitExamQuestion');
const { SubmitQuestionService } = require("../service/responseService");
const { ReviewQuestionSubmissionService } = require('../service/submitReviewLevelQuestion');
const { responseHandler } = require('../utils/response');
const { logger } = require('../utils/logger');

class UserResponseController {
  static async saveUserResponse(req, res, next) {
    try {
      req.body.user = req.headers.loggedUser;
      const result = await SubmitQuestionService.saveUserResponse(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      logger.info(error.message);
      return next(error);
    }
  }

  static async saveReviewQuestionResponse(req, res, next) {
    try {
      req.body.user = req.headers.loggedUser;
      const result = await ReviewQuestionSubmissionService.saveReviewQuestionResponse(
        req.body,
      );
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      logger.info(error.message);
      return next(error);
    }
  }

  static async saveExamQuestionResponse(req, res, next) {
    try {
      req.body.user = req.headers.loggedUser;
      const result = await ExamSubmissionService.submitExamQuestion(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      logger.info(error.message);
      return next(error);
    }
  }

  static async saveExamQuestionResponse(req, res, next) {
    try {
      req.body.user = req.headers.loggedUser;
      const result = await UserResponseService.submitExamQuestion(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      logger.info(error.message);
      return next(error);
    }
  }
}

module.exports = { UserResponseController };

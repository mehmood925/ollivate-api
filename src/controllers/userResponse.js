const { ExamSubmissionService } = require('../service/submitExamQuestion');
const { SubmitQuestionService } = require("../service/submitQuestion");
const { ReviewQuestionSubmissionService } = require('../service/submitReviewLevelQuestion');
const { responseHandler } = require('../utils/response');
const { logger } = require('../utils/logger');

class UserResponseController {
  static async submitQuestionResponse(req, res, next) {
    try {
      req.body.user = req.headers.loggedUser;
      const result = await SubmitQuestionService.submitQuestionResponse(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      logger.info(error.message);
      return next(error);
    }
  }

  static async submitRewiewQuestion(req, res, next) {
    try {
      req.body.user = req.headers.loggedUser;
      const result = await ReviewQuestionSubmissionService.submitRewiewQuestion(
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

  static async submitExamQuestion(req, res, next) {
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
}

module.exports = { UserResponseController };

const { ExamSubmissionService } = require('../service/submitExamQuestion');
const { SubmitQuestionService } = require('../service/submitQuestion');
const { LeaderboardService } = require('../service/leaderboard');
const {
  ReviewQuestionSubmissionService,
} = require('../service/submitReviewLevelQuestion');
const { responseHandler } = require('../utils/response');
const { logger } = require('../utils/logger');
const { SubmitSpaceRepetitionService } = require('../service/submitSpaceRepetiton');

class UserResponseController {
  static async submitQuestionResponse(req, res, next) {
    try {
      req.body.user = req.headers.loggedUser;

      const result = await SubmitQuestionService.submitQuestionResponse(
        req.body,
      );

      let leaderboard = await LeaderboardService.leaderboardStandings({
        loggedUser: req.headers.loggedUser,
        filter: undefined,
        include_best_filter: undefined,
        direction: 'around',
        page: 1,
        limit: 10,
      });

      result.loggedUserRankingUpdated = leaderboard?.loggedUserRankingUpdated;

      result.leaderboardRank = leaderboard?.loggedUser?.rank;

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
      let result = await ReviewQuestionSubmissionService.submitRewiewQuestion(
        req.body,
      );
      const leaderboard = await LeaderboardService.leaderboardStandings({
        loggedUser: req.headers.loggedUser,
        filter: undefined,
        include_best_filter: undefined,
        direction: 'around',
        page: 1,
        limit: 10,
      });
      result.loggedUserRankingUpdated = leaderboard?.loggedUserRankingUpdated;
      result.leaderboardRank = leaderboard?.loggedUser?.rank;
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
      let result = await ExamSubmissionService.submitExamQuestion(req.body);
      const leaderboard = await LeaderboardService.leaderboardStandings({
        loggedUser: req.headers.loggedUser,
        filter: undefined,
        include_best_filter: undefined,
        direction: 'around',
        page: 1,
        limit: 10,
      });
      result.loggedUserRankingUpdated = leaderboard?.loggedUserRankingUpdated;
      result.leaderboardRank = leaderboard?.loggedUser?.rank;
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      logger.info(error.message);
      return next(error);
    }
  }

  static async submitRedoQuestionResponse(req, res, next) {
    try {
      req.body.user = req.headers.loggedUser;
      

      const result = await SubmitQuestionService.submitRedoQuestionResponse(
        req.body,
      );

      let leaderboard = await LeaderboardService.leaderboardStandings({
        loggedUser: req.headers.loggedUser,
        filter: undefined,
        include_best_filter: undefined,
        direction: 'around',
        page: 1,
        limit: 10,
      });

      result.loggedUserRankingUpdated = leaderboard?.loggedUserRankingUpdated;
      result.leaderboardRank = leaderboard?.loggedUser?.rank;

      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      logger.info(error.message);
      return next(error);
    }
  }

  static async submitSpaceRepetitionResponse(req, res, next) {
    try {
      req.body.user = req.headers.loggedUser;


      const result = await SubmitSpaceRepetitionService.submitSpaceRepetitionQuestionResponse(
        req.body,
      );

      let leaderboard = await LeaderboardService.leaderboardStandings({
        loggedUser: req.headers.loggedUser,
        filter: undefined,
        include_best_filter: undefined,
        direction: 'around',
        page: 1,
        limit: 10,
      });

      result.loggedUserRankingUpdated = leaderboard?.loggedUserRankingUpdated;
      result.leaderboardRank = leaderboard?.loggedUser?.rank;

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

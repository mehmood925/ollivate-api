const { UserDal } = require('../dal');
const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { SubmitQuestionUtilClass } = require('./submitQuestionUtil');
const { logger } = require('../utils/logger');
const { processDailyQuests } = require('../utils/questAlgorithm');
const RedisCache = require('../utils/cache');
class ReviewQuestionSubmissionService {
  static submitRewiewQuestion = async (params) => {
    const { user, question } = params;
    const pong = await RedisCache.ping();
    logger.info(
      `API >> Save Revw Response >> userId: ${user.id}, questionId: ${question.questionId}, ===========================================`,
    );
    logger.info(
      `API >> Save Revw Response >> userId: ${user.id}, questionId: ${question.questionId}, pong: ${pong}`,
    );
    if (!pong) {
      throw new CustomError(ERROR_CODES.REDIS_CONNECTION_ERROR);
    }
    await SubmitQuestionUtilClass.bruteForceCheck(user.id);

    const isPremium = await SubmitQuestionUtilClass.validateHearts({
      userId: user.id,
    });
    logger.info(
      `API >> Save Revw Response >> userId: ${user.id}, questionId: ${question.questionId}, isPremium: ${isPremium}`,
    );
    const format = await SubmitQuestionUtilClass.validateQuestionFromTags(
      question.questionId,
    );

    logger.info(
      `API >> Save Revw Response >> userId: ${user.id}, questionId: ${question.questionId}, question format: ${format}`,
    );

    /* Review Question validation */
    const levelId = question.levelId;
    const { cacheObj, isAttemptedBefore } =
      await this.validateReviewQuestionFromCache({
        userId: user.id,
        levelId,
        questionId: question.questionId,
      });

    /** Process Question based on question format */
    switch (format) {
      case CONSTANTS.MCQ:
        return await this.processReviewMCQQuestion({
          user,
          question,
          format,
          cacheObj,
          levelId,
          isPremium,
          isAttemptedBefore,
        });
      case 'FITB':
      case 'BOOLEAN':
      case 'MATCH':
        return null;
      default:
        return null;
    }
  };

  static validateReviewQuestionFromCache = async (params) => {
    let { userId, levelId, questionId } = params;
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, validateReviewQuestionFromCache`,
    );
    let reviewQuestions = await RedisCache.get(
      CONSTANTS.CACHE_REVIEW_LESSON,
      `${userId}:${levelId}`,
    );
    if (!reviewQuestions) {
      throw new CustomError(ERROR_CODES.REVIEW_QUESTION_NOT_FOUND);
    }
    const cacheObj = JSON.parse(reviewQuestions);
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, review level cache questions length: ${cacheObj.questions.length}`,
    );
    const [cacheQuestion] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    let isAttemptedBefore = false;
    if (cacheQuestion?.isAttempted && cacheQuestion?.isAttemptedCorrect) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
    }
    if (cacheQuestion?.isAttempted && !cacheQuestion?.isAttemptedCorrect) {
      isAttemptedBefore = true;
    }
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, review level cache question isAttemptedBefore: ${isAttemptedBefore}`,
    );
    return { cacheObj, isAttemptedBefore };
  };

  static processReviewMCQQuestion = async (params) => {
    let {
      user,
      question,
      format,
      cacheObj,
      levelId,
      isPremium,
      isAttemptedBefore,
    } = params;
    const userId = user.id;

    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await SubmitQuestionUtilClass.validateResponse(question, user);
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${question.questionId}, levelId: ${levelId},  processReviewMCQQuestion, isCorrect: ${isCorrect}, hintChecked: ${hintChecked}`,
    );

    /* Question reward calculation */
    let xp = await SubmitQuestionUtilClass.calculateXp(
      question,
      isCorrect,
      isAttemptedBefore,
      hintChecked,
    );
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${question.questionId}, levelId: ${levelId}, xpAchieved: ${xp}`,
    );

    /* Streak Calculation */
    const { streak, isUpdated, streakPopup } =
      await SubmitQuestionUtilClass.processStreak({
        userId,
      });
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${question.questionId}, levelId: ${levelId}, streak: ${streak}`,
    );

    const isLessonCompleted = await this.updateReviewQuestionsInCache({
      questionId: question.questionId,
      userId,
      levelId,
      cacheObj,
      isCorrect,
      xp,
    });
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${question.questionId}, levelId: ${levelId}, isReviewLevelComplete: ${isLessonCompleted}`,
    );
    /* Database records preparation */
    await SubmitQuestionUtilClass.inserRecords({
      question,
      isCorrect,
      hintChecked,
      xp,
      userId,
      format,
      user,
      isPremium,
    });

    /* Record Insertion in Cache required for Quest internal working and inactivity notifications */
    const _cacheRecord = {
      timestamp: new Date(Date.now()).getTime(),
      phone: user.phone,
      email: user.email,
    };
    RedisCache.set(CONSTANTS.USER_RESPONSE_TIMESTAMPS, user.id, _cacheRecord);

    /* Daily quests module function call */
    processDailyQuests({
      userId,
    });

    const lessonXp = cacheObj.questions
      .filter((obj) => obj.isAttemptedCorrect)
      .reduce((sum, obj) => sum + obj.xp_achieved, 0);

    if (isLessonCompleted && streakPopup) {
      // update the streak popup to false in database
      await UserDal.updateById(userId, [
        {
          column: 'streak_popup',
          value: false,
        },
      ]);
    }

    return {
      isCorrect,
      correctAnswers,
      streak,
      isStreakUpdated: isUpdated,
      xpAchieved: xp,
      isLessonCompleted,
      lessonXp,
      isFirstLesson: isLessonCompleted ? streakPopup : false,
    };
  };

  static updateReviewQuestionsInCache = async (params) => {
    let { questionId, userId, levelId, cacheObj, isCorrect, xp } = params;
    const [question] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    question.isAttempted = true;
    question.xp_achieved = question.xp_achieved > 0 ? question.xp_achieved : xp;

    if (isCorrect) question.isAttemptedCorrect = true;

    const index = cacheObj.questions.findIndex(
      (obj) => obj.questionId === questionId,
    );

    if (index !== -1) {
      cacheObj.questions.splice(index, 1);
      cacheObj.questions.push(question);
    }

    cacheObj.answeredQuestions = cacheObj.questions.filter(
      (obj) => obj.isAttemptedCorrect,
    ).length;

    cacheObj.progress =
      (cacheObj.answeredQuestions / cacheObj.totalQuestions) * 100;

    RedisCache.set(
      CONSTANTS.CACHE_REVIEW_LESSON,
      `${userId}:${levelId}`,
      cacheObj,
    );
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId},  updated the data in cache`,
    );
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, updated the data in cache: progress: ${cacheObj.progress}`,
    );
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, updated the data in cache: totalQuestions: ${cacheObj.totalQuestions}`,
    );
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, updated the data in cache: answeredQuestions: ${cacheObj.answeredQuestions}`,
    );

    return cacheObj.progress === 100 ? true : false;
  };
}

module.exports = { ReviewQuestionSubmissionService };

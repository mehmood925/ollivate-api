const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { UserTagDal, UserDal } = require('../dal');
const { SubmitQuestionUtilClass } = require('./submitQuestionUtil');
const { logger } = require('../utils/logger');
const { processDailyQuests } = require('../utils/questAlgorithm');
const RedisCache = require('../utils/cache');

class RevisedLessonQuestionSubmissionClass {
  static processRevisedLesson = async (params) => {
    const { lessonId, user, question } = params;
    const userId = user.id;
    if (!question.questionId) {
      logger.info(
        `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, lessonId: ${lessonId}, processing empty revised lesson`,
      );
      return await this.processEmptyRevisedLesson(params);
    }
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, lessonId: ${lessonId}, processing non-empty revised lesson`,
    );

    const isPremium = await SubmitQuestionUtilClass.validateHearts({ userId });

    const format = await SubmitQuestionUtilClass.validateQuestionFromTags(
      question.questionId,
    );

    /* Revised Lesson validation */
    const { cacheObj, isAttemptedBefore } =
      await this.validateRevisedLessonInCache({
        userId,
        lessonId,
        questionId: question.questionId,
      });
    /** Process Question based on question format */
    switch (format) {
      case CONSTANTS.MCQ:
        return await this.processRevisedMCQ({
          user,
          question,
          format,
          lessonId,
          cacheObj,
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

  static processEmptyRevisedLesson = async (params) => {
    const { lessonId, user } = params;
    const userId = user.id;
    let streakObj;
    const _existingRevisedLesson = await UserTagDal.getByUserIdAndTagId({
      user_id: userId,
      tag_id: lessonId,
    });

    if (_existingRevisedLesson || _existingRevisedLesson?.is_lesson_complete) {
      throw new CustomError(ERROR_CODES.LESSON_ALREADY_COMPLETED);
    } else {
      streakObj = await SubmitQuestionUtilClass.processStreak({ userId });
      logger.info(
        `API >> Save User Response >> userId: ${userId}, saving empty revised lesson with lessonId: ${lessonId}`,
      );
      await UserTagDal.create({
        user_id: userId,
        tag_id: lessonId,
        tag_type: CONSTANTS.LESSON,
        user_answer_count: 0,
        is_lesson_complete: true,
        flawless: false,
      });
    }
    const isLessonCompleted = true;
    if (isLessonCompleted && streakObj.streakPopup) {
      // update the streak popup to false in database
      await UserTagDal.updateById(userId, [
        {
          column: 'streak_popup',
          value: false,
        },
      ]);
    }

    return {
      isCorrect: true,
      correctAnswers: [],
      streak: streakObj.streak,
      isStreakUpdated: streakObj.isUpdated,
      xpAchieved: 0,
      isLessonCompleted,
      lessonXp: 0,
      isFirstLesson: isLessonCompleted ? streakObj.streakPopup : false,
    };
  };

  static validateRevisedLessonInCache = async (params) => {
    let { userId, lessonId, questionId } = params;
    let revisedLesson = await RedisCache.get(
      CONSTANTS.CACHE_REVISED_LESSON,
      `${userId}:${lessonId}`,
    );
    if (!revisedLesson) {
      throw new CustomError(ERROR_CODES.REVIESED_LESSON_NOT_FOUND);
    }
    let isAttemptedBefore = false;
    const cacheObj = JSON.parse(revisedLesson);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, processing non-empty revised lesson, revised lesson cache questions length: ${cacheObj.questions.length}`,
    );
    const [cacheQuestion] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    if (!cacheQuestion) {
      throw new CustomError(ERROR_CODES.REVIESED_QUESTION_NOT_FOUND);
    }
    if (cacheQuestion?.isAttemptedCorrect) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
    }
    if (cacheQuestion?.isAttempted && !cacheQuestion?.isAttemptedCorrect) {
      isAttemptedBefore = true;
    }
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, processing non-empty revised lesson, revised lesson cache question isAttemptedBefore: ${isAttemptedBefore}`,
    );
    return { cacheObj, isAttemptedBefore };
  };

  static processRevisedMCQ = async (params) => {
    let {
      user,
      question,
      format,
      lessonId,
      cacheObj,
      isPremium,
      isAttemptedBefore,
    } = params;
    const userId = user.id;
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, lessonId: ${lessonId}, revised lesson: ProcessRevisedMCQ`,
    );

    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await SubmitQuestionUtilClass.validateResponse(question, user);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, lessonId: ${lessonId}, revised lesson: isCorrect: ${isCorrect}, hintChecked: ${hintChecked}`,
    );

    /* Question reward calculation */
    let xp = await SubmitQuestionUtilClass.calculateXp(
      question,
      isCorrect,
      isAttemptedBefore,
      hintChecked,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, lessonId: ${lessonId}, revised lesson: xpAchieved: ${xp}`,
    );

    const cacheObjResponse = await this.updateRevisedLessonInCache({
      questionId: question.questionId,
      userId,
      lessonId,
      cacheObj,
      isCorrect,
      xp,
    });

    /* User Tags records processing */
    const isLessonCompleted = await this.processRevisedLessonUserTags({
      questionId: question.questionId,
      userId,
      lessonId,
      isCorrect,
      cacheObjResponse,
    });

    /* Streak Calculation */
    const { streak, isUpdated, streakPopup } = await SubmitQuestionUtilClass.processStreak({
      userId,
    });
    logger.info(
      `API >> Save User Response >> userId: ${userId}, currentStreak: ${streak}`,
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

    if (isLessonCompleted && streakPopup) {
      // update the streak popup to false in database
      await UserTagDal.updateById(userId, [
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
      lessonXp: cacheObjResponse.lessonXp,
      isFirstLesson: isLessonCompleted ? streakPopup : false,
    };
  };

  static processRevisedLessonUserTags = async (params) => {
    const { userId, lessonId, questionId, isCorrect, cacheObjResponse } =
      params;
    const { progress, answeredQuestions } = cacheObjResponse;
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, revised lesson : processRevisedLessonUserTags`,
    );

    const _existingRevisedLesson = await UserTagDal.getByUserIdAndTagId({
      user_id: userId,
      tag_id: lessonId,
    });

    if (_existingRevisedLesson) {
      logger.info(
        `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, revised lesson : lesson already exists in user_tag table`,
      );
      if (isCorrect) {
        logger.info(
          `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, revised lesson : updating the question count in user_tag table`,
        );
        await UserTagDal.updateById(_existingRevisedLesson.id, [
          { column: 'user_answer_count', value: answeredQuestions },
          {
            column: 'is_lesson_complete',
            value: progress === 100 ? true : false,
          },
        ]);
      }
      return progress === 100 ? true : false;
    }
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, revised lesson : lesson does not exist in user_tag table`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, revised lesson : creating entry revised lesson`,
    );
    await UserTagDal.create({
      user_id: userId,
      tag_id: lessonId,
      tag_type: CONSTANTS.LESSON,
      user_answer_count: isCorrect ? 1 : 0,
      is_lesson_complete: progress === 100 ? true : false,
      flawless: false,
    });
    return progress === 100 ? true : false;
  };

  static updateRevisedLessonInCache = async (params) => {
    let { questionId, userId, lessonId, cacheObj, isCorrect, xp } = params;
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
      CONSTANTS.CACHE_REVISED_LESSON,
      `${userId}:${lessonId}`,
      cacheObj,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, revised lesson : updated the data in cache`,
    );
    const responseObject = {
      progress: cacheObj.progress,
      totalQuestions: cacheObj.totalQuestions,
      answeredQuestions: cacheObj.answeredQuestions,
      lessonXp: cacheObj.questions
        .filter((obj) => obj.isAttemptedCorrect)
        .reduce((sum, obj) => sum + obj.xp_achieved, 0),
    };
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, revised lesson : updated the data in cache: progress: ${responseObject.progress}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, revised lesson : updated the data in cache: totalQuestions: ${responseObject.totalQuestions}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, revised lesson : updated the data in cache: answeredQuestions: ${responseObject.answeredQuestions}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, revised lesson : updated the data in cache: lessonXp: ${responseObject.lessonXp}`,
    );
    return responseObject;
  };
}

module.exports = { RevisedLessonQuestionSubmissionClass };

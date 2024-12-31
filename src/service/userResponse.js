const moment = require('moment-timezone');
const { UserResponseDal } = require('../dal/userResponse');
const { UserQuestionBacklogDal } = require('../dal/userQuestionBacklog');
const { UserQuestionTimelineDal } = require('../dal/userQuestionTimeline');
const { UserDal } = require('../dal');
const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { EpocCalculation } = require('../utils/epocCalculation');
const { UserTagDal } = require('../dal/userTag');
const { QuestionOptionDal } = require('../dal/questionOption');
const { TagDal } = require('../dal/tag');
const { logger } = require('../utils/logger');
const { processDailyQuests } = require('../utils/questAlgorithm');
const RedisCache = require('../utils/cache');
class UserResponseService {
  static saveUserResponse = async (params) => {
    logger.info(
      `API >> Save User Response >> userId: ${params.user.id}, questionId: ${params.question.questionId}`,
    );
    const { user, question } = params;
    await this.bruteForceCheck(user.id);

    /* Hierarchy validation */
    const lessonId = question.lessonId;
    const levelId = question.levelId;
    const lesson = await this.validateInput(lessonId, levelId);

    if (
      lesson.version === CONSTANTS.REVISED ||
      lesson.title === 'Revised Lesson'
    ) {
      logger.info(
        `API >> Save User Response >> userId: ${user.id}, processing revised lesson`,
      );
      return await this.processRevisedLesson({
        lessonId,
        user,
        question,
      });
    }
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, processing normal lesson`,
    );
    return await this.processNormalLesson({
      lessonId,
      user,
      question,
    });
  };

  static bruteForceCheck = async (userId) => {
    /* Brute Force Attack Prevention Check */
    const duplicateCheck = await RedisCache.get(
      CONSTANTS.SAVE_USER_RESPONSE,
      userId,
    );
    if (duplicateCheck != null) {
      throw new CustomError(ERROR_CODES.BRUTE_FORCE_PREVENTION);
    }
    RedisCache.setWithExpiry(CONSTANTS.SAVE_USER_RESPONSE, userId, true, 1);
  };

  static validateInput = async (lessonId, levelId) => {
    const response = await TagDal.verifyTagExistance([
      { id: levelId, type: 'level' },
      { id: lessonId, type: 'lesson' },
    ]);
    logger.info(
      `API >> Save User Response >> response from validateTagExistance: ${response}, lessonId: ${lessonId}, levelId: ${levelId}`,
    );
    if (!response) {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
    const lesson = await TagDal.getByIndex('id', lessonId);
    if (!lesson) {
      throw new CustomError(ERROR_CODES.ERROR_SAVING_QUESTIONS);
    }
    return lesson;
  };

  static processRevisedLesson = async (params) => {
    const { lessonId, user, question } = params;
    const userId = user.id;
    if (!question.questionId) {
      logger.info(
        `API >> Save User Response >> userId: ${user.id}, processing empty revised lesson`,
      );
      return await this.processEmptyRevisedLesson(params);
    }
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, processing non-empty revised lesson`,
    );

    // heart validation goes here

    const format = await this.validateQuestionFromTags(question.questionId);

    /* Revised Lesson validation */
    const cacheObj = await this.validateRevisedLessonInCache({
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
        });
      case 'FITB':
      case 'BOOLEAN':
      case 'MATCH':
        return null;
      default:
        return null;
    }
  };

  static validateRevisedLessonInCache = async (params) => {
    let { userId, lessonId, questionId } = params;
    let revisedLesson = await RedisCache.get(
      CONSTANTS.REVISED_LESSONS,
      `${userId}:${lessonId}`,
    );
    if (!revisedLesson) {
      throw new CustomError(ERROR_CODES.REVIESED_LESSON_NOT_FOUND);
    }
    const cacheObj = JSON.parse(revisedLesson);
    const [cacheQuestion] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    if (!cacheQuestion) {
      throw new CustomError(ERROR_CODES.REVIESED_QUESTION_NOT_FOUND);
    }
    if (cacheQuestion?.isAttemptedCorrect) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
    }
    return cacheObj;
  };

  static validateQuestionFromTags = async (questionId) => {
    const questionData = await TagDal.getByIndex('id', questionId);
    if (!questionData || questionData.type !== CONSTANTS.QUESTION)
      throw new CustomError(ERROR_CODES.INVALID_QUESTION);
    return questionData.format;
  };

  static processEmptyRevisedLesson = async (params) => {
    const { lessonId, user } = params;
    const userId = user.id;
    let streak;
    const _existingRevisedLesson = await UserTagDal.getByUserIdAndTagId({
      user_id: userId,
      tag_id: lessonId,
    });

    if (_existingRevisedLesson || _existingRevisedLesson?.is_lesson_complete) {
      throw new CustomError(ERROR_CODES.LESSON_ALREADY_COMPLETED);
    } else {
      streak = await this.processStreak({ userId });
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

    return {
      isCorrect: true,
      correctAnswers: [],
      streak: streak,
      xpAchieved: 0,
      isLessonCompleted: true,
    };
  };

  static processNormalLesson = async (params) => {
    const { lessonId, user, question } = params;

    // heart validation goes here

    const format = await this.validateQuestionFromTags(question.questionId);

    //const isNew = await this.isQuestionNew(question);

    /* Fetch Revised Questions of this lesson */
    const { cacheObj, isRevised } =
      await this.checkNormalQuestionsForLessonInCache({
        userId: user.id,
        lessonId,
        questionId: question.questionId,
      });

    /** Process Question based on question format */
    switch (format) {
      case CONSTANTS.MCQ:
        return await this.processNormalMCQ({
          user,
          question,
          format,
          lessonId,
          cacheObj,
          isRevised,
        });
      case 'FITB':
      case 'BOOLEAN':
      case 'MATCH':
        return null;
      default:
        return null;
    }
  };

  /*  SAVE USER RESPONSE REVISED LESSON   */
  static processRevisedMCQ = async (params) => {
    let { user, question, format, lessonId, cacheObj } = params;
    const userId = user.id;

    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await UserResponseService.validateResponse(question, user);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, isCorrect: ${isCorrect}, hintChecked: ${hintChecked}`,
    );

    /* Question reward calculation */
    let xp = await this.calculateXpForRevisedLesson(question, isCorrect);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, xpAchieved: ${xp}`,
    );

    const cacheObjResponse = await this.updateRevisedLessonInCache({
      questionId: question.questionId,
      userId,
      lessonId,
      cacheObj,
      isCorrect,
    });

    /* User Tags records processing */
    const isLessonCompleted = await this.processRevisedLessonUserTags({
      userId,
      lessonId,
      isCorrect,
      cacheObjResponse,
    });

    /* Streak Calculation */
    const streak = await UserResponseService.processStreak({
      userId,
    });
    logger.info(
      `API >> Save User Response >> userId: ${userId}, currentStreak: ${streak}`,
    );

    /* Database records preparation */
    await this.inserRecords({
      question,
      isCorrect,
      hintChecked,
      xp,
      userId,
      format,
      user,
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

    return {
      isCorrect,
      correctAnswers,
      streak,
      xpAchieved: xp,
      isLessonCompleted,
    };
  };

  /*  SAVE USER RESPONSE    */
  static processNormalMCQ = async (params) => {
    let { user, question, format, lessonId, cacheObj, isRevised } = params;
    const userId = user.id;

    const isAttemptedBefore = await UserTagDal.getByUserIdAndTagId({
      user_id: userId,
      tag_id: question.questionId,
    });

    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await UserResponseService.validateResponse(question, user);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, isCorrect: ${isCorrect}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, hintChecked: ${hintChecked}`,
    );

    let xp = await this.calculateXp(
      question,
      isCorrect,
      isAttemptedBefore,
      isRevised,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, xpAchieved: ${xp}`,
    );

    const cacheObjResponse = await this.updateNormalQuestionsInCache({
      questionId: question.questionId,
      userId,
      lessonId,
      cacheObj,
      isCorrect,
      isRevised,
    });

    /* User Tags records processing */
    const isLessonCompleted = await this.processNormalLessonUserTags({
      questionId: question.questionId,
      userId,
      lessonId,
      isCorrect,
      cacheObjResponse,
      isRevised,
    });

    /* Streak Calculation */
    const streak = await UserResponseService.processStreak({
      userId,
    });
    logger.info(
      `API >> Save User Response >> userId: ${userId}, currentStreak: ${streak}`,
    );

    /* Database records preparation */
    await this.inserRecords({
      question,
      isCorrect,
      hintChecked,
      xp,
      userId,
      format,
      user,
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

    return {
      isCorrect,
      correctAnswers,
      streak,
      xpAchieved: xp,
      isLessonCompleted,
    };
  };

  /*  SAVE USER RESPONSE    */
  static validateResponse = async (question) => {
    const options = await QuestionOptionDal.getAllByIndex(
      'question_id',
      question.questionId,
    );
    const correctOptions = options
      .filter((opt) => opt.option_status === 'correct')
      .map((option) => option.id);
    let isCorrect = this.isAnswerCorrect(
      correctOptions,
      question.selectedOptions,
    );
    if (question.hintChecked) isCorrect = false;
    const correctAnswers = options
      .filter((opt) => opt.option_status === 'correct')
      .map((option) => ({ id: option.id, title: option.option }));
    return {
      isCorrect,
      hintChecked: question.hintChecked,
      correctAnswers,
    };
  };

  /*  SAVE USER RESPONSE    */
  static isQuestionNew = async (question) => {
    const isNew = await TagDal.getByTagIdAndParentId({
      tagId: question.questionId,
      parentId: question.lessonId,
    });
    return isNew ? true : false;
  };

  /*  SAVE USER RESPONSE    */
  static isAnswerCorrect = (correctOptions, selectedOptions) => {
    return (
      selectedOptions.length === correctOptions.length &&
      selectedOptions.every((option) => correctOptions.includes(option))
    );
  };

  /*  SAVE USER RESPONSE    */
  static calculateXp = async (
    question,
    isCorrect,
    isAttemptedBefore,
    isRevised,
  ) => {
    if (isCorrect) {
      const questionData = await TagDal.getByIndex('id', question.questionId);
      if (isRevised) {
        return questionData.linked_xp;
      }
      if (isAttemptedBefore) return 0;
      return questionData.linked_xp;
    }
    return 0;
  };

  static calculateXpForRevisedLesson = async (question, isCorrect) => {
    if (isCorrect) {
      const questionData = await TagDal.getByIndex('id', question.questionId);
      return questionData.linked_xp;
    }
    return 0;
  };

  /*  SAVE USER RESPONSE REVISED LESSON   */
  static processRevisedLessonUserTags = async (params) => {
    const { userId, lessonId, isCorrect, cacheObjResponse } = params;
    const { progress, answeredQuestions } = cacheObjResponse;

    const _existingRevisedLesson = await UserTagDal.getByUserIdAndTagId({
      user_id: userId,
      tag_id: lessonId,
    });

    if (_existingRevisedLesson) {
      // if (_existingRevisedLesson?.is_lesson_complete)
      //   throw new CustomError(ERROR_CODES.LESSON_ALREADY_COMPLETED);
      logger.info(
        `API >> Save User Response >> userId: ${userId}, updating revised lesson question count lessonId: ${lessonId}`,
      );

      if (isCorrect) {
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
      `API >> Save User Response >> userId: ${userId}, creating entry revised lesson with 1 questions lessonId: ${lessonId}`,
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

  /*  SAVE USER RESPONSE    */
  static processNormalLessonUserTags = async (params) => {
    const {
      questionId,
      userId,
      lessonId,
      isCorrect,
      cacheObjResponse,
      isRevised,
    } = params;

    let isLessonComplete = false;
    let isLessonFlawless = false;

    if (isRevised) {
      if (cacheObjResponse.progress === 100) return true;
      return false;
    }
    const preparedUserTags = await TagDal.getParentDataInHierarchy(questionId);
    for (let tag of preparedUserTags) {
      /* this will be processed from quesiton towards domain */
      const existingUserTag = await UserTagDal.getByUserIdAndTagId({
        user_id: userId,
        tag_id: tag.id,
      });
      logger.info(
        `API >> Save User Response >> userId: ${userId}, existingUserTagId: ${existingUserTag?.id}, existingUserTagType: ${existingUserTag?.tag_type}`,
      );
      /* This check will ensure the tags do not get repeated for a user in userTags */
      if (!existingUserTag) {
        await UserTagDal.create({
          user_id: userId,
          tag_id: tag.id,
          tag_type: tag.type,
          user_answer_count: isCorrect ? 1 : 0,
          flawless: tag.type === CONSTANTS.QUESTION ? isCorrect : false,
        });
      } else {
        const answerCount = existingUserTag.user_answer_count + 1;

        /* Calculate if lesson is completed and if lesson is flawless or not. */
        if (tag.type === CONSTANTS.LESSON && isCorrect) {
          if (answerCount >= tag.total_no_of_questions) {
            isLessonComplete = true;
            const wrongQuestionCount =
              await UserTagDal.getFlawlessQuestionsForLesson(tag.id, userId);
            if (wrongQuestionCount === 0) isLessonFlawless = true;
          }
        }

        logger.info(
          `API >> Save User Response >> userId: ${userId}, updating userTag record with tag_id: ${existingUserTag.id}, tag_type: ${existingUserTag.type},user_answer_count: ${answerCount}`,
        );

        if (isLessonFlawless) {
          await UserTagDal.updateById(existingUserTag.id, [
            { column: 'flawless', value: true },
          ]);
        }

        await UserTagDal.updateById(existingUserTag.id, [
          { column: 'user_answer_count', value: answerCount },
        ]);
      }
    }
    if (cacheObjResponse.progress === 100) return true;
    return false;
  };

  /*  SAVE USER RESPONSE    */
  static processStreak = async (params) => {
    /* 
        Convert current_time and user last_lesson_completed_at to user's local time
        update the streak if date of both local times are not same
      */
    let user = await UserDal.getByIndex('id', params.userId);
    const userTimezone = user.timezone;

    const lastLessonDate =
      user.last_lesson_completed_at * 1
        ? moment(user.last_lesson_completed_at * 1)
            .tz(userTimezone)
            .format('YYYY-MM-DD')
        : null;

    const currentLocalDate = moment().tz(userTimezone).format('YYYY-MM-DD');
    logger.info(
      `API >> Save User Response >> userId: ${params.userId}, lastLessonDate: ${lastLessonDate}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${params.userId}, currentLocalDate: ${currentLocalDate}`,
    );
    const cols = [];
    const now = Date.now();

    if (lastLessonDate !== currentLocalDate) {
      logger.info(
        `API >> Save User Response >> userId: ${params.userId}, currentLocalDate: ${currentLocalDate}`,
      );
      user.streak_days += 1;
      cols.push({
        column: 'streak_days',
        value: user.streak_days,
      });
      cols.push({
        column: 'streak_updated_at',
        value: now,
      });
    }

    cols.push({
      column: 'last_lesson_completed_at',
      value: now,
    });
    cols.push({
      column: 'is_streak_notification_sent',
      value: false,
    });

    await UserDal.updateById(user.id, cols);
    return user.streak_days;
  };

  /*  SAVE USER RESPONSE    */
  static inserRecords = async (params) => {
    const { question, isCorrect, hintChecked, xp, userId, format, user } =
      params;
    let responseStatus = CONSTANTS.INCORRECT;
    if (isCorrect) responseStatus = CONSTANTS.CORRECT;
    if (hintChecked) responseStatus = CONSTANTS.INCORRECT;
    /* 
        This Function inserts creates/updates records for the following tables
        1. USR_RESPONSE
        2. QUESTION_OPTION
        3. USER_QUESTION_TIMELINE
        4. USER_QUESTION_BACKLOG
      */
    let state;
    let nextScheduleTimeEpoc;

    /* Insert Record USER_QUESTION_TIMELINE */
    await UserQuestionTimelineDal.create({
      question_id: question.questionId,
      user_id: userId,
      total_time_spent: question.timeSpent,
      status: responseStatus,
    });

    /* Process Options */
    await Promise.all(
      question.selectedOptions.map(async (optionId) => {
        await this.processOption({ userId, format, optionId, question });
      }),
    );

    /* Insert OR Update Record USER QUESTION BACKLOG */
    const existingBacklogEntry =
      await UserQuestionBacklogDal.findByQuestionIdAndUserId(
        question.questionId,
        userId,
      );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, existingBacklogEntryId: ${existingBacklogEntry?.id}`,
    );

    if (existingBacklogEntry) {
      logger.info(
        `API >> Save User Response >> userId: ${userId}, updating the backlogEntry: ${existingBacklogEntry?.id}`,
      );
      await UserResponseService.updateBacklogRecord({
        state,
        nextScheduleTimeEpoc,
        lastState: existingBacklogEntry.last_state,
        responseStatus,
        existingBacklogEntry,
        question,
        isCorrect,
      });
    } else {
      logger.info(
        `API >> Save User Response >> userId: ${userId}, inserting the backlog entry`,
      );
      await UserResponseService.insertBacklogRecord({
        isCorrect,
        state,
        nextScheduleTimeEpoc,
        responseStatus,
        question,
        format,
        userId,
      });
    }
    await TagDal.updateStats({
      questionId: question.questionId,
      questionType: format,
      wrongCount: isCorrect ? 0 : 1,
      rightCount: isCorrect ? 1 : 0,
      totalAttempts: 1,
      totalTimeSpent: question.timeSpent,
      hintCount: isCorrect ? 1 : 0,
    });

    /* Assign reward to user if answer is correct */
    if (isCorrect) {
      await UserDal.updateById(user.id, [
        {
          column: 'xp_achieved',
          value: user.xp_achieved + xp,
        },
      ]);
    } // else { heart deduction goes here }

    return xp;
  };

  /*  SAVE USER RESPONSE    */
  static processOption = async (params) => {
    const { userId, format, optionId, question } = params;
    /* Insert Record QUESTION_OPTION */
    /* Insert Record USER RESPONSE */

    await UserResponseDal.create({
      question_id: question.questionId,
      question_type: format,
      option_id: optionId,
      user_id: userId,
    });
    await QuestionOptionDal.updateOptionSelectionCounter(
      question.questionId,
      format,
      optionId,
    );
  };

  /*  SAVE USER RESPONSE    */
  static updateBacklogRecord = async (params) => {
    let {
      state,
      nextScheduleTimeEpoc,
      lastState,
      responseStatus,
      existingBacklogEntry,
      question,
      isCorrect,
    } = params;
    if (responseStatus === CONSTANTS.CORRECT) {
      ({ lastState, state, nextScheduleTimeEpoc } =
        UserResponseService.handleStates(
          lastState,
          state,
          nextScheduleTimeEpoc,
        ));
    } else {
      responseStatus = CONSTANTS.INCORRECT;
      state = CONSTANTS.NEW;
      lastState = CONSTANTS.NEW;
      nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(1);
    }
    await UserQuestionBacklogDal.updateById(existingBacklogEntry.id, [
      { column: 'response_status', value: responseStatus },
      {
        column: 'view_count',
        value: existingBacklogEntry.view_count + 1,
      },
      {
        column: 'wrong_count',
        value: existingBacklogEntry.wrong_count + (isCorrect ? 0 : 1),
      },
      {
        column: 'state',
        value: state,
      },
      {
        column: 'next_schedule_time_epoc',
        value: nextScheduleTimeEpoc,
      },
      {
        column: 'last_time_asked_epoc',
        value: existingBacklogEntry.next_schedule_time_epoc,
      },
      {
        column: 'hint_shown',
        value: question.hintChecked,
      },
      {
        column: 'last_state',
        value: lastState,
      },
    ]);
  };

  /*  SAVE USER RESPONSE    */
  static handleStates = (lastState, state, nextScheduleTimeEpoc) => {
    switch (lastState) {
      case CONSTANTS.NEW:
        state = CONSTANTS.LEARN;
        lastState = CONSTANTS.LEARN;
        nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(3);
        break;
      case CONSTANTS.LEARN:
        state = CONSTANTS.REVISED;
        lastState = CONSTANTS.REVISED11;
        nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(7);
        break;
      case CONSTANTS.REVISED11:
        state = CONSTANTS.REVISED;
        lastState = CONSTANTS.REVISED18;
        nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(7);
        break;
      case CONSTANTS.REVISED18:
        state = CONSTANTS.REVISED;
        lastState = CONSTANTS.REVISED48;
        nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(30);
        break;
      case CONSTANTS.REVISED48:
      case CONSTANTS.MASTER:
        state = CONSTANTS.MASTER;
        lastState = CONSTANTS.MASTER;
        nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(90);
        break;
      default:
        break;
    }
    return { lastState, state, nextScheduleTimeEpoc };
  };

  /*  SAVE USER RESPONSE    */
  static insertBacklogRecord = async (params) => {
    let {
      isCorrect,
      state,
      nextScheduleTimeEpoc,
      responseStatus,
      question,
      format,
      userId,
    } = params;
    if (isCorrect) {
      state = CONSTANTS.LEARN;
      nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(3);
    } else {
      responseStatus = CONSTANTS.INCORRECT;
      state = CONSTANTS.NEW;
      nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(1);
    }
    await UserQuestionBacklogDal.create({
      question_id: question.questionId,
      question_type: format,
      user_id: userId,
      response_status: responseStatus,
      view_count: 1,
      wrong_count: isCorrect ? 0 : 1,
      report_count: 0,
      state: state,
      next_schedule_time_epoc: nextScheduleTimeEpoc,
      last_time_asked_epoc: 0,
      hint_shown: question.hintChecked,
      last_state: state,
    });
  };

  static checkNormalQuestionsForLessonInCache = async (params) => {
    let { userId, lessonId, questionId } = params;
    let revisedQuestions = await RedisCache.get(
      CONSTANTS.REVISED_QUESTIONS,
      `${userId}:${lessonId}`,
    );
    if (!revisedQuestions) {
      throw new CustomError(ERROR_CODES.REVIESED_LESSON_NOT_FOUND);
    }
    let isRevised = false;
    const cacheObj = JSON.parse(revisedQuestions);
    const [cacheQuestion] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    if (!cacheQuestion) {
      throw new CustomError(ERROR_CODES.REVIESED_QUESTION_NOT_FOUND);
    }
    if (cacheQuestion?.isAttempted && cacheQuestion?.isAttemptedCorrect) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
    }
    if (cacheQuestion.questionVersion === 'new') isRevised = false;
    return { cacheObj, isRevised };
  };

  /*  REVIEW QUESTION    */
  static saveReviewQuestionResponse = async (params) => {
    logger.info(
      `API >> Save Review Question Response >> userId: ${params.user.id}, questionId: ${params.question.questionId}`,
    );
    const { user, question } = params;
    await this.bruteForceCheck(user.id);

    const format = await this.validateQuestionFromTags(question.questionId);

    logger.info(
      `API >> Save Review Question Response >> userId: ${params.user.id}, question format: ${format}`,
    );

    /* Review Question validation */
    const levelId = question.levelId;
    const cacheObj = await this.validateReviewQuestionFromCache({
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
        });
      case 'FITB':
      case 'BOOLEAN':
      case 'MATCH':
        return null;
      default:
        return null;
    }
  };

  /*  REVIEW QUESTION    */
  static validateReviewQuestionFromCache = async (params) => {
    let { userId, levelId, questionId } = params;
    let reviewQuestions = await RedisCache.get(
      CONSTANTS.REVIEW_QUESTIONS,
      `${userId}:${levelId}`,
    );
    if (!reviewQuestions) {
      throw new CustomError(ERROR_CODES.REVIEW_QUESTION_NOT_FOUND);
    }
    const cacheObj = JSON.parse(reviewQuestions);
    const [cacheQuestion] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    if (cacheQuestion?.isAttempted && cacheQuestion?.isAttemptedCorrect) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
    }
    return cacheObj;
  };

  /*  REVIEW QUESTION    */
  static processReviewMCQQuestion = async (params) => {
    let { user, question, format, cacheObj, levelId } = params;
    const userId = user.id;

    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await UserResponseService.validateResponse(question, user);
    logger.info(
      `API >> Save Review Question Response >> userId: ${userId}, isCorrect: ${isCorrect}`,
    );
    logger.info(
      `API >> Save Review Question Response >> userId: ${userId}, hintChecked: ${hintChecked}`,
    );

    /* Question reward calculation */
    let xp = await this.calculateReviewXp(question, isCorrect);
    logger.info(
      `API >> Save Review Question Response >> userId: ${userId}, xpAchieved: ${xp}`,
    );

    logger.info(
      `API >> Save Review Question Response >> userId: ${userId}, xpAchieved: ${xp}`,
    );

    /* Streak Calculation */
    const streak = await UserResponseService.processStreak({
      userId,
    });
    logger.info(
      `API >> Save Review Question Response >> userId: ${userId}, currentStreak: ${streak}`,
    );

    const isReviewLevelComplete = await this.updateReviewQuestionsInCache({
      questionId: question.questionId,
      userId,
      levelId,
      cacheObj,
      isCorrect,
    });

    /* Database records preparation */
    await this.inserRecords({
      question,
      isCorrect,
      hintChecked,
      xp,
      userId,
      format,
      user,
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

    return {
      isCorrect,
      correctAnswers,
      isReviewLevelComplete,
      streak,
      xpAchieved: xp,
    };
  };

  /*  REVIEW QUESTION    */
  static calculateReviewXp = async (question, isCorrect) => {
    if (isCorrect) {
      const questionData = await TagDal.getByIndex('id', question.questionId);
      return questionData.linked_xp;
    }
    return 0;
  };

  /*  REVIEW QUESTION    */
  static updateReviewQuestionsInCache = async (params) => {
    let { questionId, userId, levelId, cacheObj, isCorrect } = params;
    const [question] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    question.isAttempted = true;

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
      CONSTANTS.REVIEW_QUESTIONS,
      `${userId}:${levelId}`,
      cacheObj,
    );
    return cacheObj.progress === 100 ? true : false;
  };

  /*  REVISED LESSON    */
  static updateRevisedLessonInCache = async (params) => {
    let { questionId, userId, lessonId, cacheObj, isCorrect } = params;
    const [question] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    question.isAttempted = true;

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
      CONSTANTS.REVISED_LESSONS,
      `${userId}:${lessonId}`,
      cacheObj,
    );
    return {
      progress: cacheObj.progress,
      totalQuestions: cacheObj.totalQuestions,
      answeredQuestions: cacheObj.answeredQuestions,
    };
  };

  /*  REVISED QUESTION    */
  static updateNormalQuestionsInCache = async (params) => {
    let { questionId, userId, lessonId, cacheObj, isCorrect, isRevised } =
      params;

    const [question] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    question.isAttempted = true;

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
      CONSTANTS.REVISED_QUESTIONS,
      `${userId}:${lessonId}`,
      cacheObj,
    );
    return cacheObj;
  };
}

module.exports = { UserResponseService };

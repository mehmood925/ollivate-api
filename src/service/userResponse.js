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
const { ExamDal } = require('../dal/exam');
const { logger } = require('../utils/logger');
const { processDailyQuests } = require('../utils/questAlgorithm');
const RedisCache = require('../utils/cache');
class UserResponseService {
  static saveUserResponse = async (params) => {
    const { user, question } = params;
    const pong = await RedisCache.ping();
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, ================================================`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, pong: ${pong}`,
    );
    if (!pong) {
      throw new CustomError(ERROR_CODES.REDIS_CONNECTION_ERROR);
    }
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}`,
    );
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
        `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, lessonId: ${lessonId}, processing revised lesson`,
      );
      return await this.processRevisedLesson({
        lessonId,
        user,
        question,
      });
    }
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, lessonId: ${lessonId}, processing normal lesson`,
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
        `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, lessonId: ${lessonId}, processing empty revised lesson`,
      );
      return await this.processEmptyRevisedLesson(params);
    }
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, lessonId: ${lessonId}, processing non-empty revised lesson`,
    );

    const isPremium = await this.validateHearts({ userId });

    const format = await this.validateQuestionFromTags(question.questionId);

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
      lessonXp: 0,
    };
  };

  static processNormalLesson = async (params) => {
    const { lessonId, user, question } = params;

    const isPremium = await this.validateHearts({ userId: user.id });
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, lessonId: ${lessonId}, processing normal lesson, isPremium: ${isPremium}`,
    );
    const format = await this.validateQuestionFromTags(question.questionId);

    //const isNew = await this.isQuestionNew(question);

    /* Fetch Revised Questions of this lesson */
    const { cacheObj, isRevised, isAttemptedBefore } =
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
      await UserResponseService.validateResponse(question, user);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, lessonId: ${lessonId}, revised lesson: isCorrect: ${isCorrect}, hintChecked: ${hintChecked}`,
    );

    /* Question reward calculation */
    let xp = await this.calculateXp(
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

    return {
      isCorrect,
      correctAnswers,
      streak,
      xpAchieved: xp,
      isLessonCompleted,
      lessonXp: cacheObjResponse.lessonXp,
    };
  };

  static processNormalMCQ = async (params) => {
    let {
      user,
      question,
      format,
      lessonId,
      cacheObj,
      isRevised,
      isPremium,
      isAttemptedBefore,
    } = params;
    const userId = user.id;
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, lessonId: ${lessonId}, normal lesson: ProcessNormalMCQ`,
    );
    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await UserResponseService.validateResponse(question, user);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, lessonId: ${lessonId}, normal lesson: isCorrect: ${isCorrect}, hintChecked: ${hintChecked}`,
    );
    let xp = await this.calculateXp(
      question,
      isCorrect,
      isAttemptedBefore,
      hintChecked,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, lessonId: ${lessonId}, normal lesson: xpAchieved: ${xp}`,
    );

    const cacheObjResponse = await this.updateNormalQuestionsInCache({
      questionId: question.questionId,
      userId,
      lessonId,
      cacheObj,
      isCorrect,
      isRevised,
      xp,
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

    return {
      isCorrect,
      correctAnswers,
      streak,
      xpAchieved: xp,
      isLessonCompleted,
      lessonXp,
    };
  };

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
    // if (question.hintChecked) isCorrect = false;
    const correctAnswers = options
      .filter((opt) => opt.option_status === 'correct')
      .map((option) => ({ id: option.id, title: option.option }));
    return {
      isCorrect,
      hintChecked: question.hintChecked,
      correctAnswers,
    };
  };

  static isQuestionNew = async (question) => {
    const isNew = await TagDal.getByTagIdAndParentId({
      tagId: question.questionId,
      parentId: question.lessonId,
    });
    return isNew ? true : false;
  };

  static isAnswerCorrect = (correctOptions, selectedOptions) => {
    return (
      selectedOptions.length === correctOptions.length &&
      selectedOptions.every((option) => correctOptions.includes(option))
    );
  };

  static calculateXp = async (
    question,
    isCorrect,
    isAttemptedBefore,
    hintChecked,
  ) => {
    if (isAttemptedBefore || hintChecked) return 0;
    if (isCorrect) {
      const questionData = await TagDal.getByIndex('id', question.questionId);
      return questionData.linked_xp;
    }
    return 0;
  };

  // static calculateXpForRevisedLesson = async (question, isCorrect) => {
  //   if (isCorrect) {
  //     const questionData = await TagDal.getByIndex('id', question.questionId);
  //     return questionData.linked_xp;
  //   }
  //   return 0;
  // };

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

  static processNormalLessonUserTags = async (params) => {
    const {
      questionId,
      userId,
      lessonId,
      isCorrect,
      cacheObjResponse,
      isRevised,
    } = params;
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : processNormalLessonUserTags`,
    );
    let isLessonCompleted = false;
    let isLessonFlawless = false;

    if (isRevised) {
      if (cacheObjResponse.progress === 100) return true;
      return false;
    }
    const preparedUserTags = await TagDal.getParentDataInHierarchy(questionId);
    for (let tag of preparedUserTags) {
      const existingUserTag = await UserTagDal.getByUserIdAndTagId({
        user_id: userId,
        tag_id: tag.id,
      });
      logger.info(
        `API >> Save User Response >> userId: ${userId}, existingUserTagId: ${existingUserTag?.id}, existingUserTagType: ${existingUserTag?.tag_type}`,
      );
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
        if (tag.type === CONSTANTS.LESSON && isCorrect) {
          if (answerCount >= tag.total_no_of_questions) {
            isLessonCompleted = true;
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
      `API >> processing Streak  >> userId: ${params.userId}, lastLessonDate: ${lastLessonDate}`,
    );
    logger.info(
      `API >> processing Streak  >> userId: ${params.userId}, currentLocalDate: ${currentLocalDate}`,
    );
    const cols = [];
    const now = Date.now();

    if (lastLessonDate !== currentLocalDate) {
      logger.info(
        `API >> processing Streak  >> userId: ${params.userId}, currentLocalDate: ${currentLocalDate}`,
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
    const {
      question,
      isCorrect,
      hintChecked,
      xp,
      userId,
      format,
      user,
      isPremium,
    } = params;
    let responseStatus = CONSTANTS.INCORRECT;
    if (isCorrect) responseStatus = CONSTANTS.CORRECT;
    if (hintChecked) responseStatus = CONSTANTS.INCORRECT;
    logger.info(
      `API >> Inserting Records >>> userId: ${userId}, questionId: ${question.questionId}, inserting records`,
    );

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
    logger.info(
      `API >> Inserting Records >>> userId: ${userId}, questionId: ${question.questionId}, created UserQuestionTimelineDal`,
    );

    /* Process Options */
    await Promise.all(
      question.selectedOptions.map(async (optionId) => {
        await this.processOption({ userId, format, optionId, question });
      }),
    );
    logger.info(
      `API >> Inserting Records >>> userId: ${userId}, questionId: ${question.questionId}, updated Options`,
    );

    /* Insert OR Update Record USER QUESTION BACKLOG */
    const existingBacklogEntry =
      await UserQuestionBacklogDal.findByQuestionIdAndUserId(
        question.questionId,
        userId,
      );
    logger.info(
      `API >> Inserting Records >>> userId: ${userId}, existingBacklogEntryId: ${existingBacklogEntry?.id}`,
    );

    if (existingBacklogEntry) {
      logger.info(
        `API >> Inserting Records >>> userId: ${userId}, updating the backlogEntry: ${existingBacklogEntry?.id}`,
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
        `API >> Inserting Records >>> userId: ${userId}, inserting the backlog entry`,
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
    logger.info(
      `API >> Inserting Records >>> userId: ${userId}, questionId: ${question.questionId}, updated Tag table stats`,
    );
    if (isCorrect) {
      await UserDal.updateById(user.id, [
        {
          column: 'xp_achieved',
          value: user.xp_achieved + xp,
        },
      ]);
      logger.info(
        `API >> Inserting Records >>> userId: ${userId}, questionId: ${question.questionId}, assigned ${xp} xp to user. Now user's new xp are ${user.xp_achieved + xp}`,
      );
    }
    if (!isCorrect && !isPremium) {
      await UserDal.deductHearts({
        userId,
      });
      logger.info(
        `API >> Inserting Records >>> userId: ${userId}, questionId: ${question.questionId}, Hearts deducted`,
      );
    }
    return xp;
  };

  /*  SAVE USER RESPONSE    */
  static processOption = async (params) => {
    const { userId, format, optionId, question } = params;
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
      CONSTANTS.CACHE_LESSON,
      `${userId}:${lessonId}`,
    );
    if (!revisedQuestions) {
      throw new CustomError(ERROR_CODES.REVIESED_LESSON_NOT_FOUND);
    }
    let isRevised = false;
    let isAttemptedBefore = false;
    const cacheObj = JSON.parse(revisedQuestions);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, processing normal lesson, cache questions length: ${cacheObj.questions.length}`,
    );
    const [cacheQuestion] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    if (!cacheQuestion) {
      throw new CustomError(ERROR_CODES.REVIESED_QUESTION_NOT_FOUND);
    }
    if (cacheQuestion?.isAttempted && cacheQuestion?.isAttemptedCorrect) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
    }
    if (cacheQuestion?.isAttempted && !cacheQuestion?.isAttemptedCorrect) {
      isAttemptedBefore = true;
    }
    if (cacheQuestion.questionVersion === 'new') isRevised = false;
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, processing normal lesson, isRevised: ${isRevised}, isAttemptedBefore: ${isAttemptedBefore}`,
    );
    return { cacheObj, isRevised, isAttemptedBefore };
  };

  static saveReviewQuestionResponse = async (params) => {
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
    await this.bruteForceCheck(user.id);

    const isPremium = await this.validateHearts({ userId: user.id });
    logger.info(
      `API >> Save Revw Response >> userId: ${user.id}, questionId: ${question.questionId}, isPremium: ${isPremium}`,
    );
    const format = await this.validateQuestionFromTags(question.questionId);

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
      await UserResponseService.validateResponse(question, user);
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${question.questionId}, levelId: ${levelId},  processReviewMCQQuestion, isCorrect: ${isCorrect}, hintChecked: ${hintChecked}`,
    );

    /* Question reward calculation */
    let xp = await this.calculateXp(
      question,
      isCorrect,
      isAttemptedBefore,
      hintChecked,
    );
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${question.questionId}, levelId: ${levelId}, xpAchieved: ${xp}`,
    );

    /* Streak Calculation */
    const streak = await UserResponseService.processStreak({
      userId,
    });
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${question.questionId}, levelId: ${levelId}, streak: ${streak}`,
    );

    const isReviewLevelComplete = await this.updateReviewQuestionsInCache({
      questionId: question.questionId,
      userId,
      levelId,
      cacheObj,
      isCorrect,
      xp,
    });
    logger.info(
      `API >> Save Revw Response >> userId: ${userId}, questionId: ${question.questionId}, levelId: ${levelId}, isReviewLevelComplete: ${isReviewLevelComplete}`,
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

    return {
      isCorrect,
      correctAnswers,
      streak,
      xpAchieved: xp,
      isLessonCompleted: isReviewLevelComplete,
      lessonXp,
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
    // logger.info(
    //   `API >> Save Revw Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, updated the data in cache: lessonXp: ${responseObject.lessonXp}`,
    // );
    return cacheObj.progress === 100 ? true : false;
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

  static updateNormalQuestionsInCache = async (params) => {
    let { questionId, userId, lessonId, cacheObj, isCorrect, isRevised, xp } =
      params;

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

    RedisCache.set(CONSTANTS.CACHE_LESSON, `${userId}:${lessonId}`, cacheObj);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : updated the data in cache`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : updated the data in cache: progress: ${cacheObj.progress}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : updated the data in cache: totalQuestions: ${cacheObj.totalQuestions}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : updated the data in cache: answeredQuestions: ${cacheObj.answeredQuestions}`,
    );
    // logger.info(
    //   `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : updated the data in cache: lessonXp: ${responseObject.lessonXp}`,
    // );
    return cacheObj;
  };

  static validateHearts = async (params) => {
    const user = await UserDal.getByIndex('id', params.userId);
    if (!user) throw new CustomError(ERROR_CODES.INSUFFICIENT_HEARTS);
    if (!user.is_premium && user.heart < 1)
      throw new CustomError(ERROR_CODES.INSUFFICIENT_HEARTS);
    return user.is_premium;
  };

  static submitExamQuestion = async (params) => {
    const { user, question } = params;
    logger.info(
      `API >> Save Exam Response >> userId: ${user.id}, questionId: ${question.questionId}, ===========================================`,
    );
    await this.bruteForceCheck(user.id);

    const isPremium = await this.validateHearts({ userId: user.id });
    logger.info(
      `API >> Save Exam Response >> userId: ${user.id}, questionId: ${question.questionId}, isPremium: ${isPremium}`,
    );
    const format = await this.validateQuestionFromTags(question.questionId);

    logger.info(
      `API >> Save Exam Response >> userId: ${user.id}, questionId: ${question.questionId}, question format: ${format}`,
    );
    const examId = question.examId;
    /* Exam Question validation */
    const examQuestionsObject = await this.validateExamQuestionFromDb({
      userId: user.id,
      examId,
      questionId: question.questionId,
      hintChecked: question.hintChecked,
    });

    /** Process Question based on question format */
    switch (format) {
      case CONSTANTS.MCQ:
        return await this.processExamMCQQuestion({
          user,
          question,
          format,
          examQuestionsObject,
          examId,
          isPremium,
        });
      case 'FITB':
      case 'BOOLEAN':
      case 'MATCH':
        return null;
      default:
        return null;
    }
  };

  static validateExamQuestionFromDb = async (params) => {
    let { userId, examId, questionId, hintChecked } = params;
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${questionId}, examId: ${examId}, validateExamQuestionFromDb`,
    );
    let examQuestionsObject = await ExamDal.listQuestionsByExam({
      userId,
      examId,
    });
    if (!examQuestionsObject) {
      throw new CustomError(ERROR_CODES.EXAM_QUESTION_NOT_FOUND);
    }
    examQuestionsObject.questions = examQuestionsObject.questions.questions;
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${questionId}, examId: ${examId}, exam questions length: ${examQuestionsObject.questions.length}`,
    );
    if (examQuestionsObject.is_game_mode === false && hintChecked === true) {
      throw new CustomError(ERROR_CODES.CANNOT_USE_HINT);
    }
    const [examQuestion] = examQuestionsObject.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    if (!examQuestion) {
      throw new CustomError(ERROR_CODES.EXAM_QUESTION_NOT_FOUND);
    }
    if (examQuestion?.isAttempted) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
    }
    return examQuestionsObject;
  };

  static processExamMCQQuestion = async (params) => {
    let { user, question, format, examQuestionsObject, examId, isPremium } =
      params;
    const userId = user.id;

    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await UserResponseService.validateResponse(question, user);
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${question.questionId}, examId: ${examId},  processExamMCQQuestion, isCorrect: ${isCorrect}, hintChecked: ${hintChecked}`,
    );

    /* Question reward calculation */
    let xp = await this.calculateXp(question, isCorrect, false, hintChecked);
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${question.questionId}, examId: ${examId}, xpAchieved: ${xp}`,
    );

    /* Streak Calculation */
    const streak = await UserResponseService.processStreak({
      userId,
    });
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${question.questionId}, examId: ${examId}, streak: ${streak}`,
    );

    const { isExamComplete, xpAchieved } = await this.updateExamQuestionsInDb({
      questionId: question.questionId,
      userId,
      examId,
      examQuestionsObject,
      isCorrect,
      xp,
    });
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${question.questionId}, examId: ${examId}, isReviewLevelComplete: ${isExamComplete}`,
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

    return {
      isCorrect,
      correctAnswers,
      streak,
      xpAchieved: xp,
      isExamCompleted: isExamComplete,
      lessonXp: xpAchieved,
    };
  };

  static updateExamQuestionsInDb = async (params) => {
    let { questionId, userId, examId, examQuestionsObject, isCorrect, xp } =
      params;
    const [question] = examQuestionsObject.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    question.isAttempted = true;
    question.xp_achieved = question.xp_achieved > 0 ? question.xp_achieved : xp;

    if (isCorrect) question.isAttemptedCorrect = true;

    const index = examQuestionsObject.questions.findIndex(
      (obj) => obj.questionId === questionId,
    );

    if (index !== -1) {
      examQuestionsObject.questions.splice(index, 1);
      examQuestionsObject.questions.push(question);
    }
    // questions updated
    const answeredQuestions = examQuestionsObject.questions.filter(
      (obj) => obj.isAttempted,
    ).length;
    
    const progress =
      (answeredQuestions / examQuestionsObject.total_questions) * 100;
    
    const xpAchieved = examQuestionsObject.questions
      .filter((obj) => obj.isAttemptedCorrect)
      .reduce((sum, obj) => sum + obj.xp_achieved, 0);

    await ExamDal.updateUserExamProgress({
      id: examQuestionsObject.id,
      questions: examQuestionsObject.questions,
      answeredQuestions,
      progress,
      xpAchieved,
    });

    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${questionId}, examId: ${examId}, updated the data in db: progress: ${progress}`,
    );
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${questionId}, examId: ${examId}, updated the data in db: totalQuestions: ${examQuestionsObject.totalQuestions}`,
    );
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${questionId}, examId: ${examId}, updated the data in db: answeredQuestions: ${answeredQuestions}`,
    );
    return { isExamComplete: progress === 100 ? true : false, xpAchieved };
  };
}

module.exports = { UserResponseService };

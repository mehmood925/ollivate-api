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
  static async saveUserResponse(params) {
    logger.info(
      `API >> Save User Response >> userId: ${params.user.id}, questionId: ${params.question.questionId}`,
    );
    const { user, question } = params;
    await this.bruteForceCheck(user.id);

    /* Hierarchy validation */
    const lessonId = question.lessonId;
    const levelId = question.levelId;
    const lesson = await this.validateInput(lessonId, levelId);

    /* Process Revised Lesson */
    if (
      lesson.version === CONSTANTS.REVISED ||
      lesson.title === 'Revised Lesson'
    ) {
      logger.info(
        `API >> Save User Response >> userId: ${user.id}, processing revised lesson`,
      );
      const response = await this.processRevisedLesson({
        lessonId,
        user,
        question,
      });
      return response;
    }

    /** Get Question From Tags */
    const questionData = await TagDal.getByIndex('id', question.questionId);
    if (!question || questionData.type !== CONSTANTS.QUESTION)
      throw new CustomError(ERROR_CODES.INVALID_QUESTION);
    const format = questionData.format;
    logger.info(
      `API >> Save User Response >> userId: ${params.user.id}, question format: ${format}`,
    );

    /** Process Question based on question format */
    switch (format) {
      case CONSTANTS.MCQ:
        return await this.processMCQ({
          user,
          question,
          format,
        });
      case 'FITB':
      case 'BOOLEAN':
      case 'MATCH':
        return null;
      default:
        return null;
    }
  }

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

  /*  SAVE USER RESPONSE REVISED LESSON   */
  static processRevisedLesson = async (params) => {
    const { lessonId, user, question } = params;
    let streak;
    const userId = user.id;
    if (!question.questionId) {
      /* Revised Lesson is empty. 
      Check if lesson already exists in user_tag table. if exists, throw error, Lesson already submitted.
      else, Create Record in user_tag table with is_lessom_complete: true.
      */
      const _existingRevisedLesson = await UserTagDal.getByUserIdAndTagId({
        user_id: userId,
        tag_id: lessonId,
      });
      if (
        _existingRevisedLesson ||
        _existingRevisedLesson?.is_lesson_complete
      ) {
        throw new CustomError(ERROR_CODES.LESSON_ALREADY_COMPLETED);
      } else {
        streak = await this.processStreak({ userId });
        logger.info(
          `API >> Save User Response >> userId: ${userId}, saving revised lesson with 0 questions lessonId: ${lessonId}`,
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
        isRevisedLessonCompleted: true,
      };
    } else {
      /* Revised Lesson is not empty. 
      Check if lesson already exists in user_tag table. 
        if exists, check if completed, 
          if completed, throw error Lesson already submitted,
        else update the lesson user_answer_count and isLessonCompleted based on count (increment answer_count of only lesson).
      else, Create Record in user_tag table with is_lessom_complete: false and user_answer_count to 1.
      */

      // process options and backlog queries.
      /** Get Question From Tags */
      const questionData = await TagDal.getByIndex('id', question.questionId);
      if (!question || questionData.type !== CONSTANTS.QUESTION)
        throw new CustomError(ERROR_CODES.INVALID_QUESTION);
      const format = questionData.format;

      /** Process Question based on question format */
      switch (format) {
        case CONSTANTS.MCQ:
          return await this.processRevisedMCQ({
            user,
            question,
            format,
            lessonId,
          });
        case 'FITB':
        case 'BOOLEAN':
        case 'MATCH':
          return null;
        default:
          return null;
      }
    }
  };

  /*  SAVE USER RESPONSE REVISED LESSON   */
  static processRevisedMCQ = async (params) => {
    let { user, question, format, lessonId } = params;
    const userId = user.id;
    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await UserResponseService.validateQuestion(question, user);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, isCorrect: ${isCorrect}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, hintChecked: ${hintChecked}`,
    );

    /* Question reward calculation */
    let xp = await this.calculateXp(question, isCorrect);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, xpAchieved: ${xp}`,
    );

    /* User Tags records processing */
    const isRevisedLessonCompleted = await this.processRevisedUserTags({
      userId,
      lessonId,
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
      isRevisedLessonCompleted,
    };
  };

  /*  SAVE USER RESPONSE    */
  static processMCQ = async (params) => {
    let { user, question, format } = params;
    const userId = user.id;

    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await UserResponseService.validateQuestion(question, user);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, isCorrect: ${isCorrect}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, hintChecked: ${hintChecked}`,
    );

    /* Question reward calculation */
    /* xp assignment */
    const isAttemptedBefore = await UserTagDal.getByUserIdAndTagId({
      user_id: userId,
      tag_id: question.questionId,
    });

    /* Question reward calculation */
    let xp = await this.calculateXp(question, isCorrect, isAttemptedBefore);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, xpAchieved: ${xp}`,
    );

    logger.info(
      `API >> Save User Response >> userId: ${userId}, xpAchieved: ${xp}`,
    );

    /* User Tags records processing */
    await this.processUserTags({
      questionId: question.questionId,
      userId,
      isCorrect,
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
    };
  };

  /*  SAVE USER RESPONSE    */
  static validateQuestion = async (question) => {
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
  static isAnswerCorrect(correctOptions, selectedOptions) {
    return (
      selectedOptions.length === correctOptions.length &&
      selectedOptions.every((option) => correctOptions.includes(option))
    );
  }

  /*  SAVE USER RESPONSE    */
  static calculateXp = async (question, isCorrect, isAttemptedBefore) => {
    if (isCorrect) {
      const questionData = await TagDal.getByIndex('id', question.questionId);
      let xp = 0;
      const isNew = await TagDal.getByTagIdAndParentId({
        tagId: question.questionId,
        parentId: question.lessonId,
      });
      if (isNew) {
        if (isAttemptedBefore) {
          xp = 0; /* This is the case when a question is being answered not for the first time but question is not revised. */
        } else {
          xp = questionData.linked_xp;
        }
      } else {
        /* Question is revised. The xp will be rewarded like normal flow. */
        xp = questionData.linked_xp;
      }
      return xp;
    }
    return 0;
  };

  /*  SAVE USER RESPONSE REVISED LESSON   */
  static processRevisedUserTags = async (params) => {
    const { userId, lessonId } = params;
    let isLessonCompleted = false;

    const _existingRevisedLesson = await UserTagDal.getByUserIdAndTagId({
      user_id: userId,
      tag_id: lessonId,
    });
    if (_existingRevisedLesson) {
      if (
        _existingRevisedLesson?.is_lesson_complete ||
        _existingRevisedLesson?.user_answer_count > 9
      ) {
        throw new CustomError(ERROR_CODES.LESSON_ALREADY_COMPLETED);
      } else {
        logger.info(
          `API >> Save User Response >> userId: ${userId}, updating revised lesson with question count lessonId: ${lessonId}`,
        );
        const answerCount = _existingRevisedLesson.user_answer_count + 1;
        if (answerCount > 9) {
          isLessonCompleted = true;
        }
        await UserTagDal.updateById(_existingRevisedLesson.id, [
          { column: 'user_answer_count', value: answerCount },
          { column: 'is_lesson_complete', value: isLessonCompleted },
        ]);
        return isLessonCompleted;
      }
    } else {
      logger.info(
        `API >> Save User Response >> userId: ${userId}, saving revised lesson with 1 questions lessonId: ${lessonId}`,
      );
      await UserTagDal.create({
        user_id: userId,
        tag_id: lessonId,
        tag_type: CONSTANTS.LESSON,
        user_answer_count: 1,
        is_lesson_complete: false,
        flawless: false,
      });
      return isLessonCompleted;
    }
  };

  /*  SAVE USER RESPONSE    */
  static processUserTags = async (params) => {
    const { questionId, userId, isCorrect } = params;

    let isLessonFlawless = false;

    /* 
    These tags will be fetched from tag table based on questionId and will have hierarchy towards domain 
    to be saved in userTags table. If they do not exist in userTag, data will be inserted, otherwise answercount will be incremented.
    */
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
        /* 
          This case will become active whenever a new question will be submitted.
          This will insert a new record in system
          */
        await UserTagDal.create({
          user_id: userId,
          tag_id: tag.id,
          tag_type: tag.type,
          user_answer_count: 1,
          flawless:
            tag.type === CONSTANTS.QUESTION
              ? isCorrect
                ? true
                : false
              : false,
        });
      } else {
        /*
          if userTag exists, increment its answer count. 
          */
        const answerCount = existingUserTag.user_answer_count + 1;

        // if (answerCount > tag.total_no_of_questions) {
        //   logger.info(
        //     `API >> Save User Response >> userId: ${userId}, error because completed answer count are greater than original dependents: answer_count = ${answerCount} and original count = ${tag.total_no_of_questions}`,
        //   );
        //   throw new CustomError(ERROR_CODES.ANSWER_COUNT_EXCEEDED);
        // }

        /* Calculate if lesson is completed and if lesson is flawless or not. */
        if (tag.type === CONSTANTS.LESSON) {
          if (answerCount >= tag.total_no_of_questions) {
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
  };

  /*  SAVE USER RESPONSE    */
  static async processStreak(params) {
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
  }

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
    if (isCorrect)
      await UserDal.updateById(user.id, [
        {
          column: 'xp_achieved',
          value: user.xp_achieved + xp,
        },
      ]);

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
  static async updateBacklogRecord(params) {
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
  }

  /*  SAVE USER RESPONSE    */
  static handleStates(lastState, state, nextScheduleTimeEpoc) {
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
  }

  /*  SAVE USER RESPONSE    */
  static async insertBacklogRecord(params) {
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
  }

  /*  REVIEW QUESTION    */
  static async saveReviewQuestionResponse(params) {
    logger.info(
      `API >> Save Review Question Response >> userId: ${params.user.id}, questionId: ${params.question.questionId}`,
    );
    const { user, question } = params;
    await this.bruteForceCheck(user.id);

    /** Get Question From Tags */
    const questionData = await TagDal.getByIndex('id', question.questionId);
    if (!question || questionData.type !== CONSTANTS.QUESTION)
      throw new CustomError(ERROR_CODES.INVALID_QUESTION);
    const format = questionData.format;
    logger.info(
      `API >> Save Review Question Response >> userId: ${params.user.id}, question format: ${format}`,
    );

    /* Review Question validation */
    const levelId = question.levelId;
    const cacheObj = await this.checkReviewQuestion({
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
  }

  /*  REVIEW QUESTION    */
  static async checkReviewQuestion(params) {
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
  }

  /*  REVIEW QUESTION    */
  static processReviewMCQQuestion = async (params) => {
    let { user, question, format, cacheObj, levelId } =
      params;
    const userId = user.id;

    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await UserResponseService.validateQuestion(question, user);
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
    let xp = 0;
    if (isCorrect) {
      const questionData = await TagDal.getByIndex('id', question.questionId);
      xp = questionData.linked_xp;
      return xp;
    } else {
      return 0;
    }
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
    return false;
  };
}

module.exports = { UserResponseService };

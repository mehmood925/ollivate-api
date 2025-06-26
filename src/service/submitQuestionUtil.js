const moment = require('moment-timezone');
const { UserQuestionBacklogDal } = require('../dal/userQuestionBacklog');
const { UserQuestionTimelineDal } = require('../dal/userQuestionTimeline');
const { UserDal, CrnaTagDal, CrnaQuestionOptionDal, CrnaUserResponseDal, CrnaUserQuestionTimelineDal } = require('../dal');
const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { QuestionOptionDal } = require('../dal/questionOption');
const { TagDal } = require('../dal/tag');
const { logger } = require('../utils/logger');
const { UserResponseDal } = require('../dal/index');
const RedisCache = require('../utils/cache');
const { EpocCalculation } = require('../utils/epocCalculation');
const { StreakHistoryDal } = require('../dal/streakHistory');

class SubmitQuestionUtilClass {
  static bruteForceCheck = async (userId) => {
    /* Brute Force Attack Prevention Check */
    console.log('before brute force check')
    const duplicateCheck = await RedisCache.get(
      CONSTANTS.SAVE_USER_RESPONSE,
      userId,
    );

    console.log(duplicateCheck)

    if (duplicateCheck != null) {
      throw new CustomError(ERROR_CODES.BRUTE_FORCE_PREVENTION);
    }

    await RedisCache.setWithExpiry(CONSTANTS.SAVE_USER_RESPONSE, userId, true, 1);
    console.log('after set with expiry')
  };

  static validateInput = async (lessonId, levelId, userRole=CONSTANTS.ROLE_SRNA) => {
    let response = null;
    if(userRole === CONSTANTS.ROLE_SRNA){
      response = await TagDal.verifyTagExistance([
        { id: levelId, type: 'level' },
        { id: lessonId, type: 'lesson' },
      ]);
    }
    else if(userRole === CONSTANTS.ROLE_CRNA){

      response = await CrnaTagDal.verifyTagExistance([
        { id: levelId, type: 'level' },
        { id: lessonId, type: 'lesson' },
      ]);

    }

    if (!response) {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }

    let lesson = null;
    if(userRole === CONSTANTS.ROLE_SRNA){
      lesson = await TagDal.getByIndex('id', lessonId);
    }else if(userRole === CONSTANTS.ROLE_CRNA){

      lesson = await CrnaTagDal.getByIndex('id', lessonId);

    }

    if (!lesson) {
      throw new CustomError(ERROR_CODES.ERROR_SAVING_QUESTIONS);
    }
    return lesson;
  };

  static validateQuestionFromTags = async (questionId, userRole=CONSTANTS.ROLE_SRNA) => {
    let questionData = null;
    if(userRole === CONSTANTS.ROLE_SRNA){
      questionData = await TagDal.getByIndex('id', questionId);
    }else if(userRole === CONSTANTS.ROLE_CRNA){
      questionData = await CrnaTagDal.getByIndex('id', questionId);
    }
    
    if (!questionData || questionData.type !== CONSTANTS.QUESTION)
      throw new CustomError(ERROR_CODES.INVALID_QUESTION);
    return questionData.format;
  };
  
  static validateHearts = async (params) => {
    const user = await UserDal.getByIndex('id', params.userId);
    if (!user) throw new CustomError(ERROR_CODES.INSUFFICIENT_HEARTS);
    if (!user.is_premium && user.heart < 1 && (user.free_trial_status !== CONSTANTS.ACTIVE) )
      throw new CustomError(ERROR_CODES.INSUFFICIENT_HEARTS);
    return user.is_premium;
  };

  static validateResponse = async (question, user, userRole=CONSTANTS.ROLE_SRNA) => {
    let options = [];
    if(userRole === CONSTANTS.ROLE_SRNA){
      options = await QuestionOptionDal.getAllByIndex(
        'question_id',
        question.questionId,
      );
    }else if(userRole === CONSTANTS.ROLE_CRNA){
      options = await CrnaQuestionOptionDal.getAllByIndex(
        'question_id',
        question.questionId,
      );
    }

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
    userRole=CONSTANTS.ROLE_SRNA
  ) => {
    if (isAttemptedBefore || hintChecked) return 0;
    if (isCorrect) {
      let questionData = {};
      if(userRole === CONSTANTS.ROLE_SRNA){
        questionData = await TagDal.getByIndex('id', question.questionId);
      }else if(userRole === CONSTANTS.ROLE_CRNA){
        questionData = await CrnaTagDal.getByIndex('id', question.questionId);
      }

      return questionData.linked_xp;
    }
    return 0;
  };


  static calculateXpSpaceRepetition = async (
    question,
    isCorrect,
    hintChecked,
    userRole=CONSTANTS.ROLE_SRNA
  ) => {
    if (hintChecked) return 0;
    if (isCorrect) {
      let questionData = {};
      if(userRole === CONSTANTS.ROLE_SRNA){
        questionData = await TagDal.getByIndex('id', question.questionId);
      }else if(userRole === CONSTANTS.ROLE_CRNA){
        questionData = await CrnaTagDal.getByIndex('id', question.questionId);
      }

      return questionData.linked_xp;
    }
    return 0;
  };

  static processStreak = async (params) => {
    /* 
          Convert current_time and user last_lesson_completed_at to user's local time
          update the streak if date of both local times are not same
        */
    let user = await UserDal.getByIndex('id', params.userId);
    const userTimezone = user.timezone;
    let isUpdated = false;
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

    if (lastLessonDate !== currentLocalDate && !params.isPreExam) {
      isUpdated = true;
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
      cols.push({
        column: 'streak_popup',
        value: true,
      });
      user.streak_popup = true;
      /* Adding streak record into streak_history table to maintain streak history of user */
      StreakHistoryDal.create({ user_id: params.userId });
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
    return { streak: user.streak_days, isUpdated, streakPopup: user.streak_popup };
  };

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
      userRole=CONSTANTS.ROLE_SRNA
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
    if(userRole === CONSTANTS.ROLE_SRNA){
      await UserQuestionTimelineDal.create({
        question_id: question.questionId,
        user_id: userId,
        total_time_spent: question.timeSpent,
        status: responseStatus,
      });
    }else if(userRole === CONSTANTS.ROLE_CRNA){

      await CrnaUserQuestionTimelineDal.create({
        question_id: question.questionId,
        user_id: userId,
        total_time_spent: question.timeSpent,
        status: responseStatus,
      });
    }
    logger.info(
      `API >> Inserting Records >>> userId: ${userId}, questionId: ${question.questionId}, created UserQuestionTimelineDal`,
    );

    /* Process Options */
    await Promise.all(
      question.selectedOptions.map(async (optionId) => {
        await this.processOption({ userId, format, optionId, question, userRole });
      }),
    );
    logger.info(
      `API >> Inserting Records >>> userId: ${userId}, questionId: ${question.questionId}, updated Options`,
    );

    /* Insert OR Update Record USER QUESTION BACKLOG */
    if(userRole === CONSTANTS.ROLE_SRNA){
      let insertBacklog = true;
      if (question.levelId) {
        const category = await TagDal.getCategoryNameByLevelId(question.levelId);
        if(category?.title?.toLowerCase().startsWith('start here')) {
          insertBacklog = false;
        }
      }
      
      logger.info(
        `API >> Inserting Records >>> userId: ${userId}, questionId: ${question.questionId}, insertBacklog: ${insertBacklog}`,
      );
      if(insertBacklog) {
        const existingBacklogEntry =
          await UserQuestionBacklogDal.findByQuestionIdAndUserId(
            question.questionId,
            userId,
            CONSTANTS.SRNA
          );
        logger.info(
          `API >> Inserting Records >>> userId: ${userId}, existingBacklogEntryId: ${existingBacklogEntry?.id}`,
        );
    
        if (existingBacklogEntry) {
          logger.info(
            `API >> Inserting Records >>> userId: ${userId}, updating the backlogEntry: ${existingBacklogEntry?.id}`,
          );
          await this.updateBacklogRecord({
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
          await this.insertBacklogRecord({
            isCorrect,
            state,
            nextScheduleTimeEpoc,
            responseStatus,
            question,
            format,
            userId,
          });
        }
      }
    }

    if(userRole === CONSTANTS.ROLE_SRNA){
      await TagDal.updateStats({
        questionId: question.questionId,
        questionType: format,
        wrongCount: isCorrect ? 0 : 1,
        rightCount: isCorrect ? 1 : 0,
        totalAttempts: 1,
        totalTimeSpent: question.timeSpent,
        hintCount: isCorrect ? 1 : 0,
      });
    }else if(userRole === CONSTANTS.ROLE_CRNA){
      await CrnaTagDal.updateStats({
        questionId: question.questionId,
        questionType: format,
        wrongCount: isCorrect ? 0 : 1,
        rightCount: isCorrect ? 1 : 0,
        totalAttempts: 1,
        totalTimeSpent: question.timeSpent,
        hintCount: isCorrect ? 1 : 0,
      });

    }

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

  static processOption = async (params) => {
    const { userId, format, optionId, question, userRole } = params;
    
    if(userRole === CONSTANTS.ROLE_SRNA){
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
        userRole
      );
    }else if(userRole === CONSTANTS.ROLE_CRNA){
      await CrnaUserResponseDal.create({
        question_id: question.questionId,
        question_type: format,
        option_id: optionId,
        user_id: userId,
      });

      await CrnaQuestionOptionDal.updateOptionSelectionCounter(
        question.questionId,
        format,
        optionId,
        userRole
      );

    }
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
      ({ lastState, state, nextScheduleTimeEpoc } = this.handleStates(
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
}

module.exports = { SubmitQuestionUtilClass };

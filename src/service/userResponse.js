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

    /* Process Revised Lesson with zero questions */
    if (lesson.total_no_of_questions === 0) {
      logger.info(
        `API >> Save User Response >> userId: ${params.user.id}, processing revised lesson with zero questions`,
      );
      return await this.processRevisedLesson({
        lessonId,
        userId: user.id,
        questionId: question.questionId,
      });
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
          lessonId,
          levelId,
          lesson,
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

  static processRevisedLesson = async (params) => {
    const { lessonId, userId, questionId } = params;
    if (questionId) {
      throw new CustomError(ERROR_CODES.QUESTIONID_MUST_BE_NULL);
    }
    /* questionId and every other field must be null in this case */
    const streak = await this.processStreak({ userId });
    const preparedUserTags = await TagDal.getParentDataInHierarchy(lessonId);

    for (let tag of preparedUserTags) {
      /* this will be processed from quesiton towards domain */
      const existingUserTag = await UserTagDal.getByUserIdAndTagId({
        user_id: userId,
        tag_id: tag.id,
      });
      logger.info(
        `API >> Save User Response >> userId: ${userId}, existingUserTagId: ${existingUserTag?.id}`,
      );

      /* This check will ensure the tags do not get repeated for a user in userTags */
      if (existingUserTag) {
        /*
            if userTag exists, increment its answer count. 
            also check if answer count exceeds total question count, throw error
            */
        let completedUserTagDependentCount = 0;
        let isUserTagcompleted = false;
        completedUserTagDependentCount = await UserTagDal.getCompletedUserTags(
          existingUserTag.tag_id,
          userId,
        );

        if (tag.direct_children === completedUserTagDependentCount) {
          isUserTagcompleted = true;
        }
        logger.info(
          `API >> Save User Response >> userId: ${userId}, revised lesson scenario > updating userTag lesson record with tag_id: ${existingUserTag.tag_id}, tag_type: ${existingUserTag.tag_type}, isUserTagcompleted: ${isUserTagcompleted}, completedUserTagDependentCount: ${completedUserTagDependentCount}, tag's total dependents: ${tag.direct_children} `,
        );

        await UserTagDal.updateById(existingUserTag.id, [
          {
            column: CONSTANTS.STATUS,
            value: isUserTagcompleted
              ? CONSTANTS.COMPLETED
              : CONSTANTS.INPROGRESS,
          },
          {
            column: CONSTANTS.COMPLETED_DIRECT_DEPENDENTS,
            value: completedUserTagDependentCount,
          },
        ]);
      } else {
        /** only revised lesson will be inserted in this block */
        await UserTagDal.create({
          user_id: userId,
          tag_id: tag.id,
          status: CONSTANTS.COMPLETED,
          tag_type: tag.type,
          total_questions: 0,
          user_answer_count: 0,
          direct_dependents: 0,
          completed_direct_dependents: 0,
          flawless: false,
        });
      }
    }

    return {
      isCorrect: true,
      isLessonCompleted: true,
      isLessonFlawless: true,
      streak: streak,
      xpAchieved: 0,
    };
  };

  static processMCQ = async (params) => {
    let { user, question, lessonId, levelId, lesson, format } = params;
    const userId = user.id;

    /* Answer validation */
    const { isCorrect, hintChecked } =
      await UserResponseService.validateQuestion(question, user);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, isCorrect: ${isCorrect}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, hintChecked: ${hintChecked}`,
    );

    /* Question reward calculation */
    const xp = await this.calculateXp(user, question, isCorrect);
    logger.info(
      `API >> Save User Response >> userId: ${userId}, xpAchieved: ${xp}`,
    );

    /* User Tags records processing */
    const { isLessonCompleted, isLessonFlawless } = await this.processUserTags({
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
      isLessonCompleted,
      isLessonFlawless,
      streak,
      xpAchieved: xp,
    };
  };

  static validateQuestion = async (question) => {
    try {
      const options = await QuestionOptionDal.getAllByIndex(
        'question_id',
        question.questionId,
      );
      const correntOptions = options
        .filter((opt) => opt.option_status === 'correct')
        .map((option) => option.id);
      let isCorrect = this.isAnswerCorrect(
        correntOptions,
        question.selectedOptions,
      );
      if (question.hintChecked) isCorrect = false;
      return {
        isCorrect,
        hintChecked: question.hintChecked,
      };
    } catch (error) {
      logger.error('line process questions');
      console.error(error.message);
    }
  };

  static isAnswerCorrect(correctOptions, selectedOptions) {
    return (
      selectedOptions.length === correctOptions.length &&
      selectedOptions.every((option) => correctOptions.includes(option))
    );
  }

  static calculateXp = async (user, question, isCorrect) => {
    try {
      const questionData = await TagDal.getByIndex('id', question.questionId);
      const xp = questionData.linked_xp;
      if (isCorrect) {
        return xp;
      }
      return 0;
    } catch (error) {
      logger.error('line process questions');
      console.error(error.message);
    }
  };

  static processUserTags = async (params) => {
    const { questionId, userId, isCorrect } = params;

    let isLessonCompleted = false;
    let isLessonFlawless = false;

    /* This query returns domain, category, topic, level, lesson and question if question exists in userTag table */
    const existingUserTagsRecords = await UserTagDal.getParentDataInHierarchy(
      questionId,
      userId,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, existingUserTagsRecordsLength: ${existingUserTagsRecords?.length}`,
    );
    if (existingUserTagsRecords) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
    }

    /* 
    These tags will be fetched from tag table based on questionId and will have hierarchy towards domain 
    to be saved in userTags table. 
    */
    const preparedUserTags = await TagDal.getParentDataInHierarchy(questionId);

    for (let tag of preparedUserTags) {
      /* this will be processed from quesiton towards domain */
      const existingUserTag = await UserTagDal.getByUserIdAndTagId({
        user_id: userId,
        tag_id: tag.id,
      });
      logger.info(
        `API >> Save User Response >> userId: ${userId}, existingUserTagId: ${existingUserTag?.id}`,
      );
      console.log({ existingUserTag });
      /* This check will ensure the tags do not get repeated for a user in userTags */
      if (existingUserTag) {
        /*
          if userTag exists, increment its answer count. 
          also check if answer count exceeds total question count, throw error
          */
        let completedUserTagDependentCount = 0;
        const count = existingUserTag.user_answer_count + 1;
        let isUserTagcompleted = false;
        completedUserTagDependentCount = await UserTagDal.getCompletedUserTags(
          existingUserTag.tag_id,
          userId,
        );
        console.log({ completedUserTagDependentCount });

        if (tag.direct_children === completedUserTagDependentCount) {
          isUserTagcompleted = true;
        }
        console.log({ isUserTagcompleted });
        logger.info(
          `API >> Save User Response >> userId: ${userId}, updating userTag lesson record with tag_id: ${tag.id}, tag_type: ${tag.type}, isUserTagcompleted: ${isUserTagcompleted}, completedUserTagDependentCount: ${completedUserTagDependentCount}, tag's total dependents: ${tag.direct_children} `,
        );

        /* the completed direct children cannot be greater than original data record */
        if (completedUserTagDependentCount > tag.direct_children) {
          logger.info(
            `API >> Save User Response >> userId: ${userId}, error because completed dependents are greater than original dependents: completedUserTagDependentCount = ${completedUserTagDependentCount} and original dependents = ${tag.direct_children}`,
          );
          throw new CustomError(ERROR_CODES.DEPENDENT_EXCEEDED);
        }
        if (count > tag.total_no_of_questions) {
          logger.info(
            `API >> Save User Response >> userId: ${userId}, error because completed answer count are greater than original dependents: answer_count = ${count} and original count = ${tag.total_no_of_questions}`,
          );
          throw new CustomError(ERROR_CODES.ANSWER_COUNT_EXCEEDED);
        }
        if (tag.type === CONSTANTS.LESSON) {
          if (count === tag.total_no_of_questions) {
            isLessonCompleted = true;
            const wrongQuestionCount =
              await UserTagDal.getFlawlessQuestionsForLesson(tag.id, userId);
            if (wrongQuestionCount === 0) isLessonFlawless = true;
          }
        }

        logger.info(
          `API >> Save User Response >> userId: ${userId}, updating userTag record with tag_id: ${existingUserTag.id}, tag_type: ${existingUserTag.type},user_answer_count: ${count}, completed_direct_dependents: ${existingUserTag.completed_direct_dependents} `,
        );

        await UserTagDal.updateById(existingUserTag.id, [
          {
            column: CONSTANTS.STATUS,
            value: isUserTagcompleted
              ? CONSTANTS.COMPLETED
              : CONSTANTS.INPROGRESS,
          },
          {
            column: CONSTANTS.COMPLETED_DIRECT_DEPENDENTS,
            value: completedUserTagDependentCount,
          },
          { column: 'user_answer_count', value: count },
          { column: 'flawless', value: isLessonFlawless ? true : false },
        ]);
      } else {
        /* 
          This case will become active whenever a new topic, category or level, lesson or question will be submitted.
          This will insert a new record in system
          */
        await UserTagDal.create({
          user_id: userId,
          tag_id: tag.id,
          status:
            tag.type === CONSTANTS.QUESTION
              ? CONSTANTS.COMPLETED
              : CONSTANTS.INPROGRESS,
          tag_type: tag.type,
          total_questions: 0,
          user_answer_count: 1,
          direct_dependents: 0,
          completed_direct_dependents:
            tag.type === CONSTANTS.QUESTION || tag.type === CONSTANTS.LESSON
              ? 1
              : 0,
          flawless:
            tag.type === CONSTANTS.QUESTION
              ? isCorrect
                ? true
                : false
              : false,
        });
      }
    }
    return {
      isLessonCompleted,
      isLessonFlawless,
    };
  };

  static async processStreak(params) {
    try {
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
    } catch (error) {
      logger.error('error in calculateStreakCounter');
      logger.error(error.message);
    }
  }

  static inserRecords = async (params) => {
    try {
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
    } catch (error) {
      console.error(error.message);
    }
  };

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
      question.format,
      optionId,
    );
  };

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
}

module.exports = { UserResponseService };

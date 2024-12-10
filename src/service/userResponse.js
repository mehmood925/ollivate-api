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
    const { user } = params;
    const duplicateCheck = await RedisCache.get(
      CONSTANTS.SAVE_USER_RESPONSE,
      user.id,
    );
    if (duplicateCheck != null) {
      throw new CustomError(ERROR_CODES.BRUTE_FORCE_PREVENTION);
    }
    RedisCache.setWithExpiry(CONSTANTS.SAVE_USER_RESPONSE, user.id, true, 10);
    let parents = [];
    /*
     * save domain,category,topic,level in user tag if not exist
     */
    const levelId = params.levelId;
    const questions = params.questions;
    const lessonId = params.lessonId;
    const response = await TagDal.verifyTagExistance([
      { id: params.levelId, type: 'level' },
      { id: params.lessonId, type: 'lesson' },
    ]);
    if (!response) {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
    const lesson = await TagDal.getByIndex('id', lessonId);
    if (!lesson) {
      throw new CustomError(ERROR_CODES.ERROR_SAVING_QUESTIONS);
    }
    const responseValidity = questions.map((question) => {
      return question.options[0].isCorrect;
    });
    let flawless = true;
    if (responseValidity.includes(false)) {
      flawless = false;
    }
    if (questions.length === 0) {
      flawless = false;
    }
    const answerCount = this.calculateAnswerCount(questions);
    // handle lesson ansestors
    const userTagParents = await UserTagDal.getParentDataInHierarchy(
      levelId,
      user.id,
    );

    if (!userTagParents) {
      const tags = await TagDal.getParentDataInHierarchy(lessonId);

      parents = await Promise.all(
        tags.map(async (parent) => {
          const existingTag = await UserTagDal.getByUserIdAndTagId({
            user_id: user.id,
            tag_id: parent.id,
          });

          if (existingTag) {
            if (existingTag.tag_type === CONSTANTS.LESSON) {
              throw new CustomError(ERROR_CODES.LESSON_ALREADY_SUBMITTED);
            }

            const count = existingTag.user_answer_count + answerCount;
            await UserTagDal.updateById(existingTag.id, [
              { column: 'user_answer_count', value: count },
            ]);

            return existingTag;
          }
          return await UserTagDal.create({
            user_id: user.id,
            tag_id: parent.id,
            status:
              parent.type === CONSTANTS.LESSON
                ? CONSTANTS.COMPLETED
                : CONSTANTS.INPROGRESS,
            tag_type: parent.type,
            user_answer_count: answerCount,
            total_questions: parent.total_no_of_questions,
            direct_dependents: parent.direct_children,
            completed_direct_dependents:
              parent.type === CONSTANTS.LESSON ? answerCount : 0,
            flawless: parent.type === CONSTANTS.LESSON ? flawless : null,
          });
        }),
      );
    } else {
      parents = userTagParents;

      //create lesson
      const existingTag = await UserTagDal.getByUserIdAndTagId({
        user_id: user.id,
        tag_id: lesson.id,
      });
      if (!existingTag) {
        await UserTagDal.create({
          user_id: user.id,
          tag_id: lesson.id,
          status: CONSTANTS.COMPLETED,
          tag_type: lesson.type,
          user_answer_count: answerCount,
          total_questions: lesson.total_no_of_questions,
          direct_dependents: lesson.direct_children,
          completed_direct_dependents: lesson.direct_children,
          flawless,
        });
      } else {
        if (existingTag.tag_type === CONSTANTS.LESSON) {
          throw new CustomError(ERROR_CODES.LESSON_ALREADY_SUBMITTED);
        }
      }

      await Promise.all(
        userTagParents.map(async (userTag) => {
          const count = userTag.user_answer_count + answerCount;
          
          await UserTagDal.updateById(userTag.id, [
            { column: 'user_answer_count', value: count },
          ]);
        }),
      );
    }
    const userId = user.id;
    await this.handleUserTags(parents, userId);
    const xpAchieved = await UserResponseService.processQuestions(
      questions,
      userId,
      user,
    );
    const newStreakCounter = await UserResponseService.calculateStreakCounter({
      userId: user.id,
    });
    await UserDal.updateById(user.id, [
      {
        column: 'xp_achieved',
        value: user.xp_achieved + xpAchieved,
      },
    ]);
    const _trackingObj = {
      timestamp: new Date(Date.now()).getTime(),
      phone: user.phone,
      email: user.email,
    };
    RedisCache.set(CONSTANTS.USER_RESPONSE_TIMESTAMPS, user.id, _trackingObj);
    processDailyQuests({
      userId,
    });
    return {
      streak: newStreakCounter,
      xpAchieved,
    };
  }

  static async handleUserTags(parents, userId) {
    await Promise.all(
      parents.map(async (parent) => {
        let completed_depen_count = 0;
        let completed = false;
        // const childTagCount = await TagDal.getChildTagCount(parent.tag_id)
        if (parent.tag_type !== CONSTANTS.LESSON) {
          /** as question are not placed in user tags */
          const completedChildTagCount = await UserTagDal.getCompletedUserTags(
            parent.tag_id,
            userId,
          );
          if (parent.direct_dependents > completedChildTagCount) {
            completed_depen_count = completedChildTagCount;
          } else {
            completed = true;
            completed_depen_count = parent.direct_dependents;
          }
          const result = await UserTagDal.updateById(parent.id, [
            {
              column: CONSTANTS.STATUS,
              value: completed ? CONSTANTS.COMPLETED : CONSTANTS.INPROGRESS,
            },
            {
              column: CONSTANTS.COMPLETED_DIRECT_DEPENDENTS,
              value: completed_depen_count,
            },
          ]);
        }
      }),
    );
  }

  static processQuestions = async (questions, userId, user) => {
    try {
      let xpAchieved = 0;
      const processOption = async (question, option, counts) => {
        const promises = [];
        if (!option.isCorrect) {
          counts.wrongCount += 1;
          counts.questionStatus = CONSTANTS.INCORRECT;
        } else {
          counts.rightCount += 1;
        }
        option.optionIds.forEach(async (id) => {
          promises.push(
            await UserResponseDal.create({
              question_id: question.questionId,
              question_type: question.questionType,
              option_id: id,
              user_id: userId,
            }),
          );
          promises.push(
            await QuestionOptionDal.updateOptionSelectionCounter(
              question.questionId,
              question.questionType,
              id,
            ),
          );
        });
        await Promise.all(promises);
      };

      const processQuestion = async (question) => {
        let state;
        let lastState;
        let nextScheduleTimeEpoc;
        const counts = {
          rightCount: 0,
          wrongCount: 0,
          questionStatus: CONSTANTS.CORRECT,
        };

        await Promise.all(
          question.options.map((option) =>
            processOption(question, option, counts),
          ),
        );

        await UserQuestionTimelineDal.create({
          question_id: question.questionId,
          user_id: userId,
          //parent_id: question.parentId,
          total_time_spent: question.timeSpent,
          status: counts.questionStatus,
        });
        if (question.reportCount > 0) {
          await TagDal.addReasonById(question.questionId, {
            user_id: userId,
            username: user.display_name,
            reason: question.reason,
          });
        }
        let responseStatus;
        let hintCount = 0;
        if (question.hintChecked) {
          responseStatus = CONSTANTS.INCORRECT;
          counts.wrongCount += 1;
          counts.rightCount -= 1;
          hintCount += 1;
        } else {
          responseStatus = CONSTANTS.CORRECT;
          if (
            counts.wrongCount === 0 // &&
            //question.questionVersion === CONSTANTS.NEW
          ) {
            xpAchieved += question.xpLinked;
          }
        }

        const existingBacklogEntry =
          await UserQuestionBacklogDal.findByQuestionIdAndUserId(
            question.questionId,
            userId,
          );

        if (existingBacklogEntry) {
          ({ state, nextScheduleTimeEpoc, responseStatus, lastState } =
            UserResponseService.handleStateForExistingBacklogEntry(
              counts,
              state,
              nextScheduleTimeEpoc,
              existingBacklogEntry.last_state,
              responseStatus,
            ));

          await UserResponseService.handleExistingBacklogEntry(
            existingBacklogEntry,
            responseStatus,
            counts,
            question,
            state,
            nextScheduleTimeEpoc,
            lastState,
          );
        } else {
          const {
            state: newState,
            nextScheduleTimeEpoc: newNextScheduleTimeEpoc,
            responseStatus: newResponseStatus,
          } = UserResponseService.handleStateForNewBacklogEntry(
            counts,
            state,
            nextScheduleTimeEpoc,
            responseStatus,
          );
          await UserResponseService.handleNewBacklogEntry(
            question,
            userId,
            newResponseStatus,
            counts,
            newState,
            newNextScheduleTimeEpoc,
          );
        }
        await TagDal.updateStats(
          question.questionId,
          question.questionType,
          counts.wrongCount,
          counts.rightCount,
          counts.wrongCount + counts.rightCount,
          question.reportCount,
          question.timeSpent,
          hintCount,
        );
      };

      await Promise.all(questions.map(processQuestion));
      return xpAchieved;
    } catch (error) {
      logger.error('line process questions');
      console.error(error.message);
    }
  };

  static async calculateStreakCounter(params) {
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

      const cols = [];
      const now = Date.now();

      if (lastLessonDate !== currentLocalDate) {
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

  static calculateAnswerCount(params) {
    return params.filter((item) => item.questionVersion === CONSTANTS.NEW)
      .length;
  }

  static handleStateForNewBacklogEntry(
    counts,
    state,
    nextScheduleTimeEpoc,
    responseStatus,
  ) {
    if (counts.wrongCount === 0) {
      state = CONSTANTS.LEARN;
      // if correct in first attempt, ask after 3 days, state will be learn
      nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(3);
    } else {
      responseStatus = CONSTANTS.INCORRECT;
      state = CONSTANTS.NEW;
      // if not correct in first attempt, ask after 1 day, state will be new
      nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(1);
    }

    return { state, nextScheduleTimeEpoc, responseStatus };
  }

  static handleStateForExistingBacklogEntry(
    counts,
    state,
    nextScheduleTimeEpoc,
    lastState,
    responseStatus,
  ) {
    if (counts.wrongCount === 0 && responseStatus === CONSTANTS.CORRECT) {
      ({ lastState, state, nextScheduleTimeEpoc } =
        UserResponseService.handleStates(
          lastState,
          state,
          nextScheduleTimeEpoc,
        ));
    } else {
      responseStatus = CONSTANTS.INCORRECT;
      state = CONSTANTS.NEW;
      // if not correct, state cycle will restart, ask after 1 day, state will be new
      lastState = CONSTANTS.NEW;
      nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(1);
    }
    return { state, nextScheduleTimeEpoc, responseStatus, lastState };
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

  static async handleNewBacklogEntry(
    question,
    userId,
    responseStatus,
    counts,
    state,
    nextScheduleTimeEpoc,
  ) {
    await UserQuestionBacklogDal.create({
      question_id: question.questionId,
      question_type: question.questionType,
      //tag_search_index: question.tag_search_index,
      user_id: userId,
      response_status: responseStatus,
      view_count: 1,
      wrong_count: counts.wrongCount,
      report_count: question.reportCount,
      state,
      next_schedule_time_epoc: nextScheduleTimeEpoc,
      last_time_asked_epoc: 0,
      hint_shown: question.hintChecked,
      last_state: state,
    });
  }

  static async handleExistingBacklogEntry(
    existingBacklogEntry,
    responseStatus,
    counts,
    question,
    state,
    nextScheduleTimeEpoc,
    lastState,
  ) {
    await UserQuestionBacklogDal.updateById(existingBacklogEntry.id, [
      //{ column: 'tag_search_index', value: question.tag_search_index },
      { column: 'response_status', value: responseStatus },
      {
        column: 'view_count',
        value: existingBacklogEntry.view_count + 1,
      },
      {
        column: 'wrong_count',
        value: existingBacklogEntry.wrong_count + counts.wrongCount,
      },
      {
        column: 'report_count',
        value: existingBacklogEntry.report_count + question.reportCount,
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
}

module.exports = { UserResponseService };

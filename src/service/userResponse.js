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
  static async saveUserResponse(params, user) {
    try {
      let parents = []
      /* 
      * save domain,category,topic,level in user tag if not exist
      */
      const levelId = params.levelId
      const questions = params.questions
      const lessonId  = params.lessonId
      const response = await TagDal.verifyTagExistance([
        {id: params.levelId, type: 'level'},
        {id: params.lessonId, type: 'lesson'}
      ])
      if(!response) {
        throw new CustomError(ERROR_CODES.INVALID_DATA)
      }
      const lesson = await TagDal.getByIndex('id', lessonId)
      if(!lesson) {
        throw new CustomError(ERROR_CODES.ERROR_SAVING_QUESTIONS)
      } else {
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
        const userTagParents = await UserTagDal.getParentDataInHierarchy(levelId, user.id)
        if(!userTagParents) {
          const tags = await TagDal.getParentDataInHierarchy(lessonId)
          parents = await Promise.all(tags.map(async parent =>  {
            const existingTag = await UserTagDal.getByUserIdAndTagId({
              user_id: user.id,
              tag_id: parent.id,
            });
            if(existingTag) return existingTag
            return await UserTagDal.create({
              user_id: user.id,
              tag_id: parent.id,
              status: parent.type === CONSTANTS.LESSON ? CONSTANTS.COMPLETED :CONSTANTS.INPROGRESS,
              tag_type: parent.type,
              user_answer_count: answerCount,
              total_questions: parent.total_no_of_questions,
              direct_dependents: parent.direct_children,
              completed_direct_dependents: parent.type === CONSTANTS.LESSON ? answerCount : 0,
              flawless: parent.type === CONSTANTS.LESSON ? flawless : null,
            })
          }))
        } else {
          parents = userTagParents
          //create lesson
          const existingTag = await UserTagDal.getByUserIdAndTagId({
            user_id: user.id,
            tag_id: lesson.id,
          });
          if(!existingTag) {
          await UserTagDal.create({
            user_id: user.id,
            tag_id: lesson.id,
            status: CONSTANTS.COMPLETED,
            tag_type: lesson.type,
            user_answer_count : answerCount,
            total_questions: lesson.total_no_of_questions,
            direct_dependents: lesson.direct_children,
            completed_direct_dependents: lesson.direct_children,
            flawless,
          })
          }
          await Promise.all(userTagParents.map(async userTag => {
            const count = userTag.user_answer_count + answerCount
            await UserTagDal.updateById(userTag.id, [
              {column: 'user_answer_count', value: count}
            ])
          })) 
        }
        const userId = user.id;
        await this.handleUserTags(parents, userId)
        const xpAchieved = await UserResponseService.processQuestions(
          questions,
          userId,
        );
        const newStreakCounter = await UserResponseService.calculateStreakCounter(user);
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
          userId
        })
        return {
          streak: newStreakCounter,
          xpAchieved,
        };
      }      
      
    } catch (error) {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
  }

  static async handleUserTags (parents, userId) {
    // const filteredParents = parents.filter(parent => parent.tag_type !== CONSTANTS.LESSON)
    //update direct_dependents and status in hierarchy
    await Promise.all(parents.map(async parent => {
      const childrenCount  = await UserTagDal.allQuestionsAnswered(parent.tag_id, userId)
      if(childrenCount?.all_questions_answered) {
        let completed_depen_count = parent.direct_dependents
          const tagCount = await TagDal.getTagCount(parent.tag_id)
          if(parent.tag_type !== CONSTANTS.LESSON) {
            /** as question are not placed in user tags */
            const userChildTagCount = await UserTagDal.getCompletedUserTags(parent.tag_id, userId)
            if(tagCount > userChildTagCount) {
              completed_depen_count = userChildTagCount
            }
          }
        await UserTagDal.updateById(parent.id, [
            {
              column: CONSTANTS.STATUS,
              value: (completed_depen_count == parent.direct_dependents ) ? CONSTANTS.COMPLETED :
              CONSTANTS.INPROGRESS
            },
            {
              column: CONSTANTS.COMPLETED_DIRECT_DEPENDENTS,
              value: completed_depen_count
            }
        ])
      }
    }))
  }

  static processQuestions = async (questions, userId) => {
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
            counts.wrongCount === 0 &&
            question.questionVersion === CONSTANTS.NEW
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
      logger.error('line process questions')
      console.error(error.message)
    }
  };

  static async calculateStreakCounter(user) {
    try {
      const now = Date.now(); // current time in milliseconds
      // const twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
      // const sixHours = 6 * 60 * 60 * 1000; // 6 hours in milliseconds

      /* eslint-disable camelcase */
      const user = await UserDal.getByIndex('id', user.id)
      const { streak_days } = user;

      let newStreakCounter = streak_days || 0;
      const cols = []
      if(streak_days === 0) {
        cols.push({
          column: 'streak_days',
          value: 1
        })
        cols.push({
          column: 'streak_updated_at',
          value: now
        })
        cols.push({
          column: 'is_streak_notification_sent',
          value: false
        })
      }
      cols.push({
        column: 'last_lesson_completed_at',
        value: now
      })
      await UserDal.updateById(user.id, cols);

      // // Determine if the lesson is attempted within the last 6 hours before the streak breaks
      // const isWithinSixHoursBeforeBreak =
      //   last_lesson_completed_at &&
      //   now - last_lesson_completed_at >= twentyFourHours - sixHours &&
      //   now - last_lesson_completed_at < twentyFourHours;

      // // Determine if the lesson is attempted exactly after 24 hours
      // const isTwentyFourHours =
      //   last_lesson_completed_at &&
      //   now - last_lesson_completed_at === twentyFourHours;

      // if (
      //   !last_lesson_completed_at ||
      //   isTwentyFourHours ||
      //   isWithinSixHoursBeforeBreak
      // ) {
      //   // Increment streak counter and update last lesson completion time
      //   newStreakCounter += 1;
      //   await UserDal.updateById(user.id, [
      //     {
      //       column: 'streak_days',
      //       value: newStreakCounter,
      //     },
      //     {
      //       column: 'last_lesson_completed_at',
      //       value: now,
      //     },
      //     {
      //       column: 'is_streak_notification_sent',
      //       value: false,
      //     },
      //   ]);
      // } 
      /* eslint-enable camelcase */
      return newStreakCounter;
    } catch (error) {
      logger.error('error in calculateStreakCounter')
      logger.error(error.message)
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

const { UserResponseDal } = require('../dal/userResponse');
const { UserQuestionBacklogDal } = require('../dal/userQuestionBacklog');
const { UserQuestionTimelineDal } = require('../dal/userQuestionTimeline');
const { UserDal } = require('../dal');
const { OptionResponseSummaryDal } = require('../dal/optionResponseSummary');
const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { EpocCalculation } = require('../utils/epocCalculation');
const {
  QuestionResponseSummaryDal,
} = require('../dal/questionResponseSummary');
const { UserTagDal } = require('../dal/userTag');
const { QuestionOptionDal } = require('../dal/questionOption');
const { TagDal } = require('../dal/tag');

class UserResponseService {
  static async insertUserTag(params) {
    const { title, type, userId, parentId } = params;
    const tag = await TagDal.getTagByNameParentIdAndType({
      title,
      parentId,
      type,
    });
    const userTag = await UserTagDal.getDataByUserAndTagId({
      tagId: tag.id,
      userId,
    });
    if (!userTag) {
      const directChildren = await TagDal.getDirectChildren({ id: tag.id });
      await UserTagDal.create({
        user_id: userId,
        tag_id: tag.id,
        parent_id: tag.parent_id || null,
        status: 'in-progress',
        total_questions: tag.total_no_of_questions,
        tag_type: tag.type,
        user_answer_count: 0,
        direct_dependents: directChildren,
        completed_direct_dependents: 0,
      });
    }
    return tag;
  }

  static async saveUserResponse(params, user) {
    const userId = user.id;

    const lesson = await UserTagDal.getByIndex('tag_id', params[0].parentId);
    if (!lesson) {
      throw new CustomError(ERROR_CODES.NOT_REGISTERED);
    }
    if (lesson.status === CONSTANTS.COMPLETED) {
      throw new CustomError(ERROR_CODES.LESSON_ALREADY_COMPLETED);
    }
    await UserTagDal.updateById(lesson.id, [
      {
        column: 'status',
        value: CONSTANTS.COMPLETED,
      },
    ]);

    await Promise.all(
      params.map(async (question) => {
        const _question = await TagDal.getByIndex('id', question.questionId);
        question.tag_search_index = _question.tag_search_index;
        return true;
      }),
    );

    const level = await TagDal.getByIndex('id', params[0].levelId);
    const tags = level.tag_search_index.split('-');
    const domain = await this.insertUserTag({
      title: tags[0],
      parentId: null,
      type: 'domain',
      userId,
    });
    const category = await this.insertUserTag({
      title: tags[1],
      parentId: domain.id,
      type: 'category',
      userId,
    });
    await this.insertUserTag({
      title: tags[2],
      parentId: category.id,
      type: 'topic',
      userId,
    });

    const xpAchieved = await UserResponseService.processQuestions(
      params,
      userId,
    );

    const newStreakCounter =
      await UserResponseService.calculateStreakCounter(user);
    await UserDal.updateById(user.id, [
      {
        column: 'xp_achieved',
        value: user.xp_achieved + xpAchieved,
      },
    ]);

    const userTagLevel = await UserTagDal.getByIndex(
      'tag_id',
      lesson.parent_id,
    );

    if (
      userTagLevel.direct_dependents ===
      userTagLevel.completed_direct_dependents * 1 + 1
    ) {
      await UserTagDal.updateById(userTagLevel.id, [
        {
          column: 'status',
          value: CONSTANTS.COMPLETED,
        },
      ]);
    }

    await UserTagDal.updateById(userTagLevel.id, [
      {
        column: 'completed_direct_dependents',
        value: userTagLevel.completed_direct_dependents * 1 + 1,
      },
    ]);

    const catId = await this.updateTopicUserTag({
      tagId: userTagLevel.parent_id,
    });

    const domId = await this.updateCategoryUserTag({ tagId: catId });

    await this.updateDomainUserTag({ tagId: domId });

    return { streak: newStreakCounter, xpAchieved };
  }

  static async updateTopicUserTag(params) {
    const { tagId } = params;

    const topicUserTag = await UserTagDal.getByIndex('tag_id', tagId);
    if (topicUserTag.status === CONSTANTS.COMPLETED) {
      throw new CustomError(ERROR_CODES.TOPIC_ALREADY_COMPLETED);
    }

    const completedNumberOfChildren =
      await UserTagDal.checkChildrenRowsWithCompletedStatus({
        id: topicUserTag.tag_id,
      });
    const numberOfChildren = await UserTagDal.checkChildrenRows({
      id: topicUserTag.tag_id,
    });

    if (completedNumberOfChildren === numberOfChildren) {
      await UserTagDal.updateById(topicUserTag.id, [
        {
          column: 'completed_direct_dependents',
          value: topicUserTag.completed_direct_dependents * 1 + 1,
        },
      ]);
    }

    if (completedNumberOfChildren === topicUserTag.direct_dependents) {
      await UserTagDal.updateById(topicUserTag.id, [
        {
          column: 'status',
          value: CONSTANTS.COMPLETED,
        },
      ]);
    }

    return topicUserTag.parent_id;
  }

  static async updateCategoryUserTag(params) {
    const { tagId } = params;

    const categoryUserTag = await UserTagDal.getByIndex('tag_id', tagId);
    if (categoryUserTag.status === CONSTANTS.COMPLETED) {
      throw new CustomError(ERROR_CODES.CATEGORY_ALREADY_COMPLETED);
    }

    const completedNumberOfChildren =
      await UserTagDal.checkChildrenRowsWithCompletedStatus({
        id: categoryUserTag.tag_id,
      });
    const numberOfChildren = await UserTagDal.checkChildrenRows({
      id: categoryUserTag.tag_id,
    });

    if (completedNumberOfChildren === numberOfChildren) {
      await UserTagDal.updateById(categoryUserTag.id, [
        {
          column: 'completed_direct_dependents',
          value: categoryUserTag.completed_direct_dependents * 1 + 1,
        },
      ]);
    }

    if (completedNumberOfChildren === categoryUserTag.direct_dependents) {
      await UserTagDal.updateById(categoryUserTag.id, [
        {
          column: 'status',
          value: CONSTANTS.COMPLETED,
        },
      ]);
    }

    return categoryUserTag.parent_id;
  }

  static async updateDomainUserTag(params) {
    const { tagId } = params;
    const domainUserTag = await UserTagDal.getByIndex('tag_id', tagId);
    if (domainUserTag.status === CONSTANTS.COMPLETED) {
      throw new CustomError(ERROR_CODES.DOMAIN_ALREADY_COMPLETED);
    }

    const completedNumberOfChildren =
      await UserTagDal.checkChildrenRowsWithCompletedStatus({
        id: domainUserTag.tag_id,
      });
    const numberOfChildren = await UserTagDal.checkChildrenRows({
      id: domainUserTag.tag_id,
    });

    if (completedNumberOfChildren === numberOfChildren) {
      await UserTagDal.updateById(domainUserTag.id, [
        {
          column: 'completed_direct_dependents',
          value: domainUserTag.completed_direct_dependents * 1 + 1,
        },
      ]);
    }

    if (completedNumberOfChildren === domainUserTag.direct_dependents) {
      await UserTagDal.updateById(domainUserTag.id, [
        {
          column: 'status',
          value: CONSTANTS.COMPLETED,
        },
      ]);
    }
  }

  static processQuestions = async (params, userId) => {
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
            parent_id: question.parentId,
            user_id: userId,
          }),
        );
        promises.push(
          await OptionResponseSummaryDal.updateCounter(
            question.questionId,
            question.questionType,
            id,
          ),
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
        parent_id: question.parentId,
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
        ({ state, nextScheduleTimeEpoc, responseStatus } =
          UserResponseService.handleStateForNewBacklogEntry(
            counts,
            state,
            nextScheduleTimeEpoc,
            responseStatus,
          ));
        await UserResponseService.handleNewBacklogEntry(
          question,
          userId,
          responseStatus,
          counts,
          state,
          nextScheduleTimeEpoc,
        );
      }
      await QuestionResponseSummaryDal.updateStats(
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

    await Promise.all(params.map(processQuestion));
    return xpAchieved;
  };

  static async calculateStreakCounter(user) {
    const now = Date.now(); // current time in milliseconds
    const twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
    const sixHours = 6 * 60 * 60 * 1000; // 6 hours in milliseconds

    /* eslint-disable camelcase */
    const { streak_days, last_lesson_completed_at } = user;
    let newStreakCounter = streak_days || 0;

    // Determine if the lesson is attempted within the last 6 hours before the streak breaks
    const isWithinSixHoursBeforeBreak =
      last_lesson_completed_at &&
      now - last_lesson_completed_at >= twentyFourHours - sixHours &&
      now - last_lesson_completed_at < twentyFourHours;

    // Determine if the lesson is attempted exactly after 24 hours
    const isTwentyFourHours =
      last_lesson_completed_at &&
      now - last_lesson_completed_at === twentyFourHours;

    if (
      !last_lesson_completed_at ||
      isTwentyFourHours ||
      isWithinSixHoursBeforeBreak
    ) {
      // Increment streak counter and update last lesson completion time
      newStreakCounter += 1;
      await UserDal.updateById(user.id, [
        {
          column: 'streak_days',
          value: newStreakCounter,
        },
        {
          column: 'last_lesson_completed_at',
          value: now,
        },
        {
          column: 'is_streak_notification_sent',
          value: false,
        },
      ]);
    }
    /* eslint-enable camelcase */
    return newStreakCounter;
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
      tag_search_index: question.tag_search_index,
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
      { column: 'tag_search_index', value: question.tag_search_index },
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

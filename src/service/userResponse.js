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

class UserResponseService {
  static async saveUserResponse(params, user) {
    try {
      const userId = user.id;
      const xpAchieved = await UserResponseService.processQuestions(
        params,
        userId,
      );
      await UserDal.updateById(user.id, [
        {
          column: 'xp_achieved',
          value: user.xp_achieved + xpAchieved,
        },
        // streak functionality will be finalized later.
        {
          column: 'streak_days',
          value: (user.streak_days += 1),
        },
      ]);
      await UserTagDal.updateTagStatus(
        params[0].parentId,
        userId,
        'lesson',
        CONSTANTS.COMPLETED,
      );
      if (params[0].isLevelCompleted) {
        await UserTagDal.updateTagStatus(
          params[0].levelId,
          userId,
          'level',
          CONSTANTS.COMPLETED,
        );
      }
    } catch (error) {
      throw new CustomError(ERROR_CODES.ERROR_SAVING_QUESTIONS);
    }
  }

  static processQuestions = async (params, userId) => {
    let xpAchieved = 0;
    const processOption = async (question, option, counts) => {
      let questionStatus = CONSTANTS.CORRECT;
      if (!option.isCorrect) {
        counts.wrongCount += 1;
        questionStatus = CONSTANTS.INCORRECT;
      } else {
        counts.rightCount += 1;
      }
      await UserResponseDal.create({
        question_id: question.questionId,
        question_type: question.questionType,
        option_id: option.optionId,
        parent_id: question.parentId,
        user_id: userId,
      });
      await UserQuestionTimelineDal.create({
        question_id: question.questionId,
        user_id: userId,
        parent_id: question.parentId,
        total_time_spent: question.timeSpent,
        status: questionStatus,
      });
      await OptionResponseSummaryDal.updateCounter(
        question.questionId,
        question.questionType,
        option.optionId,
      );
    };

    const processQuestion = async (question) => {
      let state;
      let nextScheduleTimeEpoc;
      const counts = { rightCount: 0, wrongCount: 0 };

      await Promise.all(
        question.options.map((option) =>
          processOption(question, option, counts),
        ),
      );

      let responseStatus;
      if (question.hintChecked) {
        responseStatus = CONSTANTS.INCORRECT;
        counts.wrongCount += 1;
        counts.rightCount -= 1;
      } else {
        responseStatus = CONSTANTS.CORRECT;
        xpAchieved += question.xpLinked;
      }

      const existingBacklogEntry =
        await UserQuestionBacklogDal.findByQuestionIdAndUserId(
          question.questionId,
          userId,
        );

      if (counts.wrongCount === 0) {
        state = CONSTANTS.REVISED;
        nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(4);
      } else {
        responseStatus = CONSTANTS.INCORRECT;
        state = CONSTANTS.LEARN;
        nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(2);
      }
      if (existingBacklogEntry) {
        await UserQuestionBacklogDal.updateById(existingBacklogEntry.id, [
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
        ]);
      } else {
        await UserQuestionBacklogDal.create({
          question_id: question.questionId,
          question_type: question.questionType,
          user_id: userId,
          response_status: responseStatus,
          view_count: 1,
          wrong_count: counts.wrongCount,
          report_count: question.reportCount,
          state,
          next_schedule_time_epoc: nextScheduleTimeEpoc,
          last_time_asked_epoc: 0,
          hint_shown: question.hintChecked,
        });
      }
      await QuestionResponseSummaryDal.updateCounter(
        question.questionId,
        question.questionType,
        counts.wrongCount,
        counts.rightCount,
        counts.wrongCount + counts.rightCount,
      );
    };

    await Promise.all(params.map(processQuestion));
    return xpAchieved;
  };
}

module.exports = { UserResponseService };

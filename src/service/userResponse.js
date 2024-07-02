const { UserResponseDal } = require('../dal/userResponse');
const { UserQuestionBacklogDal } = require('../dal/userQuestionBacklog');
const { UserQuestionTimelineDal } = require('../dal/userQuestionTimeline');
const { UserDal } = require('../dal');
const { OptionResponseSummaryDal } = require('../dal/optionResponseSummary');
const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { EpocCalculation } = require('../utils/epocCalculation');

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
    } catch (error) {
      throw new CustomError(ERROR_CODES.ERROR_SAVING_QUESTIONS);
    }
  }

  static processQuestions = async (params, userId) => {
    let xpAchieved = 0;

    const processOption = async (question, option) => {
      let questionStatus = CONSTANTS.CORRECT;
      if (!option.isCorrect) {
        question.wrongCount += 1;
        questionStatus = CONSTANTS.INCORRECT;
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
      // todo - update question response summary
    };

    const processQuestion = async (question) => {
      let responseStatus = CONSTANTS.CORRECT;
      question.wrongCount = 0;
      if (question.hintChecked) {
        responseStatus = CONSTANTS.INCORRECT;
      } else {
        xpAchieved += question.xpLinked;
      }

      let state;
      let nextScheduleTimeEpoc;
      if (question.wrongCount === 0) {
        state = CONSTANTS.REVISED;
        nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(4);
      } else {
        state = CONSTANTS.LEARN;
        nextScheduleTimeEpoc = EpocCalculation.calculateFutureEpoch(2);
      }

      await Promise.all(
        question.options.map((option) => processOption(question, option)),
      );

      // todo - handle update question scenario
      await UserQuestionBacklogDal.create({
        question_id: question.questionId,
        question_type: question.questionType,
        user_id: userId,
        response_status: responseStatus,
        view_count: question.viewCount,
        wrong_count: question.wrongCount,
        report_count: question.reportCount,
        state,
        next_schedule_time_epoc: nextScheduleTimeEpoc,
        last_time_asked_epoc: 0,
        hint_shown: question.hintChecked,
      });
    };

    await Promise.all(params.map(processQuestion));
    return xpAchieved;
  };
}

module.exports = { UserResponseService };

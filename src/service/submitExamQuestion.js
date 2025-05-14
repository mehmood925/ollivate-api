const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { ExamDal } = require('../dal/exam');
const { logger } = require('../utils/logger');
const { processDailyQuests } = require('../utils/questAlgorithm');
const RedisCache = require('../utils/cache');
const { SubmitQuestionUtilClass } = require('./submitQuestionUtil');
const { DateTime  } = require('luxon');
const { UserDal } = require('../dal');

class ExamSubmissionService {
  static submitExamQuestion = async (params) => {
    const { user, question } = params;
    logger.info(
      `API >> Save Exam Response >> userId: ${user.id}, questionId: ${question.questionId}, ===========================================`,
    );
    await SubmitQuestionUtilClass.bruteForceCheck(user.id);

    const isPremium = await SubmitQuestionUtilClass.validateHearts({
      userId: user.id,
    });
    logger.info(
      `API >> Save Exam Response >> userId: ${user.id}, questionId: ${question.questionId}, isPremium: ${isPremium}`,
    );
    const format = await SubmitQuestionUtilClass.validateQuestionFromTags(
      question.questionId,
    );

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
    if (
      examQuestionsObject.is_game_mode === false &&
      examQuestion?.isAttempted
    ) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
    }
    if (examQuestion?.isAttemptedCorrect) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
    }
    let isAttemptedBefore = false;
    if (
      examQuestionsObject.is_game_mode === true &&
      examQuestion?.isAttempted === true
    )
      isAttemptedBefore = true;
    examQuestionsObject.isAttemptedBefore = isAttemptedBefore;
    return examQuestionsObject;
  };

  static processExamMCQQuestion = async (params) => {
    let { user, question, format, examQuestionsObject, examId, isPremium } =
      params;
    const userId = user.id;

    /* Answer validation */
    let { isCorrect, hintChecked, correctAnswers } =
      await SubmitQuestionUtilClass.validateResponse(question, user);
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${question.questionId}, examId: ${examId},  processExamMCQQuestion, isCorrect: ${isCorrect}, hintChecked: ${hintChecked}`,
    );
    const isCorrectTmp = isCorrect;
    
    const _exam = await ExamDal.getExamById({ examId, userId });
    let examTimeExpired = false;

    if (_exam.timer) {  
      const totalTimeSpentOnExam = (DateTime.utc() - DateTime.fromJSDate(_exam.exam_started_at, { zone: 'utc' })) / 1000  // This is total time(In seconds) user spends on exam from time he started exam
      const totalExamTime = _exam.timer * _exam.question_count // This is total time(In seconds) user choose for an exam
      examTimeExpired = totalTimeSpentOnExam > totalExamTime;
    }
    isCorrect = !examTimeExpired ? isCorrect : false;
    
    /* Question reward calculation */
    let xp = _exam?.is_pre_exam ? 0 : await SubmitQuestionUtilClass.calculateXp(
      question,
      isCorrect,
      examQuestionsObject.isAttemptedBefore,
      hintChecked,
    );
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${question.questionId}, examId: ${examId}, xpAchieved: ${xp}`,
    );

    /* Streak Calculation */
    const { streak, isUpdated, streakPopup } =
      await SubmitQuestionUtilClass.processStreak({
        userId,isPreExam: _exam?.is_pre_exam,
      });
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${question.questionId}, examId: ${examId}, streak: ${streak}`,
    );

    const { isExamComplete, xpAchieved } = await this.updateExamQuestionsInDb({
      questionId: question.questionId,
      userId,
      examId,
      examQuestionsObject,
      isCorrect: isCorrectTmp,
      xp,
    });
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${question.questionId}, examId: ${examId}, isReviewLevelComplete: ${isExamComplete}`,
    );

    /* Updating timestamp and exam status in exam table against given Exam */
    await ExamDal.updateExamByFilter({ 
      filter: { id: examId },
      data: { last_question_attempted_at: new Date(), status: isExamComplete ? CONSTANTS.EXAM_COMPLETED : CONSTANTS.EXAM_IN_PROGRESS }
     });

    /* Database records preparation */
    await SubmitQuestionUtilClass.inserRecords({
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

    if (isExamComplete && streakPopup) {
      // update the streak popup to false in database
      await UserDal.updateById(userId, [
        {
          column: 'streak_popup',
          value: false,
        },
      ]);
    }

    return {
      isCorrect: examQuestionsObject.is_game_mode ? isCorrectTmp : null,
      correctAnswers: examQuestionsObject.is_game_mode ? correctAnswers : null,
      streak,
      isStreakUpdated: isUpdated,
      xpAchieved: xp,
      isExamCompleted: isExamComplete,
      lessonXp: xpAchieved,
      isFirstLesson: isExamComplete ? streakPopup : false,
      examTimeExpired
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
    const withXp = examQuestionsObject.questions.filter(
      (obj) => obj.xp_achieved > 0,
    ).length;
    let answeredQuestions;
    if (examQuestionsObject.is_game_mode)
      answeredQuestions = examQuestionsObject.questions.filter(
        (obj) => obj.isAttemptedCorrect,
      ).length;
    else
      answeredQuestions = examQuestionsObject.questions.filter(
        (obj) => obj.isAttempted,
      ).length;
      const areAllQuestionsAttemptedCorrect = examQuestionsObject.questions.every(
      (obj) => obj.isAttemptedCorrect,
    );
      const { is_game_mode, isAttemptedBefore, total_questions } = examQuestionsObject;
      let progress;
      if (is_game_mode && isAttemptedBefore) {
        progress = areAllQuestionsAttemptedCorrect ? 100 : (withXp / total_questions) * 100;
      } else if (is_game_mode) {
        progress = (withXp / total_questions) * 100;
      } else {
        progress = (answeredQuestions / total_questions) * 100;
      }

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
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${questionId}, examId: ${examId}, updated the data in db: totalQuestions: ${examQuestionsObject.total_questions}`,
    );
    logger.info(
      `API >> Save Exam Response >> userId: ${userId}, questionId: ${questionId}, examId: ${examId}, updated the data in db: answeredQuestions: ${answeredQuestions}`,
    );
    return { isExamComplete: progress === 100 ? true : false, xpAchieved };
  };
}

module.exports = { ExamSubmissionService };

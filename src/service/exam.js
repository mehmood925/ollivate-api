const { CONSTANTS } = require('../constant/constant');
const { TagDal } = require('../dal');
const { ExamDal } = require('../dal/exam');
const { UserNotesDal } = require('../dal/userNotes');
const { UserStarredDal } = require('../dal/userStarred');
const RedisCache = require('../utils/cache');
const { TagService } = require('./tag');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');

class ExamService {
  static async createExam(params) {
    const { data, user } = params;
    const { topics, title, isGameMode, questionCount, starred, notes } = data;
    const userId = user.id;
    let starredQuestionCount = 0;
    let notesQuestionCount = 0;
    let normalQuestionCount = questionCount;
    let normalQuestions = [];
    let notesQuestions = [];
    let starredQuestions = [];

    /* Fetch questions which are starred */
    if (starred) {
      starredQuestionCount = Math.floor(questionCount / 2);
      starredQuestions = await ExamDal.FetchExamStarredQuestions(
        topics,
        starredQuestionCount,
        userId,
      );
      console.log({ starredQuestionCount: starredQuestions.length });
    }

    /* Fetch questions which have notes */
    if (notes) {
      notesQuestionCount = Math.floor(questionCount / 2);
      notesQuestions = await ExamDal.FetchExamNotesQuestions(
        topics,
        notesQuestionCount,
        userId,
      );
      console.log({ notesQuestionCount: notesQuestions.length });
    }

    let fetchedQuestions = [...starredQuestions, ...notesQuestions];
    fetchedQuestions = this.removeDuplicates(fetchedQuestions);
    const fetchedQuestionIds = fetchedQuestions.map((item) => item.question_id);

    normalQuestionCount = questionCount - fetchedQuestions.length;

    normalQuestions = await ExamDal.FetchExamNormalQuestions(
      topics,
      normalQuestionCount,
      userId,
      fetchedQuestionIds,
    );

    let questions = [...fetchedQuestions, ...normalQuestions];
    questions = this.removeDuplicates(questions);

    if (!isGameMode)
      questions = questions.map(
        ({ rational, hint, hint_url, rationale_url, reference, ...rest }) =>
          rest,
      );

    const processedQuestions = await this.processExamQuestionList(
      questions,
      userId,
    );

    const hierarchy = await this.prepareHierarchy(topics);
    const examId = await ExamDal.createExam({
      topics,
      userId,
      title,
      isGameMode,
      starred,
      notes,
      hierarchy,
      questions: processedQuestions,
    });

    RedisCache.set(CONSTANTS.CACHE_EXAM, `${userId}:${examId}`, {
      totalQuestions: processedQuestions.length,
      answeredQuestions: processedQuestions.filter(
        (obj) => obj.isAttemptedCorrect,
      ).length,
      progress:
        (processedQuestions.filter((obj) => obj.isAttemptedCorrect).length /
          processedQuestions.length) *
        100,
      questions: processedQuestions,
    });

    return examId;
  }

  static async prepareHierarchy(data) {
    const hierarchy = await TagDal.prepareHierarchyFromTopics(data);
    return hierarchy.reduce((acc, { type, title }) => {
      if (!acc[type]) acc[type] = [];
      if (!acc[type].includes(title)) acc[type].push(title);
      return acc;
    }, {});
  }

  static removeDuplicates(arr) {
    return Object.values(
      arr.reduce(
        (acc, obj) =>
          acc[obj.question_id] ? acc : { ...acc, [obj.question_id]: obj },
        {},
      ),
    );
  }

  static async processExamQuestionList(questions, userId) {
    return await Promise.all(
      questions.map(async (question) => {
        let isStarred = false;
        let notes = [];

        const starredData = await UserStarredDal.getByUserIdAndTagId({
          user_id: userId,
          tag_id: question.question_id,
        });
        if (starredData) isStarred = true;

        const questionNotes = await UserNotesDal.getByUserIdAndTagId({
          user_id: userId,
          tag_id: question.question_id,
        });
        if (questionNotes) notes = questionNotes;

        return {
          questionId: question.question_id,
          domain: question.domain,
          category: question.category,
          topic: question.topic,
          questionTitle: question.question_title,
          reference: question.reference,
          questionType: question.question_type,
          statement: question.statement,
          icon: question.icon,
          hintUrl: question.hint_url,
          rationaleUrl: question.rationale_url,
          metadataStatus: question.metadata_status,
          hint: question.hint,
          rational: question.rational,
          options: question.options,
          questionImage: question.icon,
          questionVersion: question.question_version,
          isStarred,
          notes,
          isAttempted: false,
          isAttemptedCorrect: false,
          xp_achieved: 0,
        };
      }),
    );
  }

  static async listExams(params) {
    const query = ExamDal.generateListExamsQuery(params);
    const result = await ExamDal.fetchByQuery(query);
    return result;
  }

  static async getExamById(params) {
    const response = await ExamDal.getExamById(params);
    if (!response) throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    const questions = await this.refreshExamQuestionList(
      response.questions.questions,
      response.is_game_mode,
    );
    return {
      id: response.id,
      questions,
    };
  }

  static async retakeExam(params) {
    const examData = await this.getExamDataById(params);
    if (!examData) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    const title = this.getFormattedTime();
    const requestBody = {
      title: `Retake Exam ${title}`,
      isGameMode: examData.is_game_mode,
      questionCount: examData.question_count,
      starred: examData.starred,
      notes: examData.notes,
      topics: examData.topics,
    };
    const result = await this.createExam({
      data: requestBody,
      user: { id: params.userId },
    });
    return result;
  }

  static getFormattedTime() {
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const seconds = now.getSeconds().toString().padStart(2, '0');
    const day = now.getDate().toString().padStart(2, '0');
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const year = now.getFullYear();

    return `${day}/${month}/${year}T${hours}:${minutes}:${seconds}`;
  }

  static async getExamDataById(params) {
    const response = await ExamDal.getExamDataById(params);
    return response;
  }

  static async refreshExamQuestionList(questions, isGameMode) {
    return await Promise.all(
      questions.map(async (question) => {
        const _question = await TagDal.getByIndex('id', question.questionId);
        question.questionTitle = _question.title;
        question.statement = _question.title;
        question.icon = _question.icon ? _question.icon : '';
        if (isGameMode) {
          question.hintUrl = _question.images_url?.hintUrl
            ? _question.images_url?.hintUrl
            : '';
          question.rationaleUrl = _question.images_url?.rationaleUrl
            ? _question.images_url?.rationaleUrl
            : '';
          question.hint = _question.hint;
          question.rational = _question.rationale;
          question.reference = _question.reference;
        }
        return question;
      }),
    );
  }

  static async deleteExam(params) {
    const { examId, userId } = params;
    const response = await ExamDal.deleteExam(params);
    if (!response) throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    RedisCache.set(CONSTANTS.CACHE_EXAM, `${userId}:${examId}`, {
      totalQuestions: -1,
      answeredQuestions: -1,
      progress: -1,
      questions: [],
    });

    return response;
  }
}
module.exports = { ExamService };

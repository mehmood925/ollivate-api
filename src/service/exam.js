const { DateTime  } = require('luxon');
const { CONSTANTS } = require('../constant/constant');
const { TagDal, QuestionOptionDal } = require('../dal');
const { ExamDal } = require('../dal/exam');
const { UserNotesDal } = require('../dal/userNotes');
const { UserStarredDal } = require('../dal/userStarred');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { logger } = require('../utils/logger');
const { shuffleAndReturnList } = require('../utils/shuffle');
const {
  checkMembership,
  currentDateCreatedExamCount,
} = require('../utils/heart');

class ExamService {
  static async createExam(params) {
    const { data, user } = params;
    const { topics, title, isGameMode, questionCount = 0, starred, notes, timer , preExamId} = data;
    const userId = user.id;
    let isPremium = await checkMembership({ userId });
    if(preExamId){
      const examExist = await ExamDal.preExamExists(preExamId);
      if(!examExist){
        throw new CustomError(ERROR_CODES.INVALID_DATA);
      }
    }
    if (!isPremium) {
      const currentDateExamCount = await currentDateCreatedExamCount({
        userId,
      });
      if (currentDateExamCount > CONSTANTS.FREE_USER_EXAMS_LIMIT)
        throw new CustomError(ERROR_CODES.MEMBERSHIP_ERROR_EXAM_CREATE);
      if (questionCount > 10 && !preExamId)
        throw new CustomError(
          ERROR_CODES.MEMBERSHIP_ERROR_EXAM_CREATE_QUESTION_COUNT,
        );
    }
    let starredQuestionCount = 0;
    let notesQuestionCount = 0;
    let normalQuestionCount = questionCount;
    let normalQuestions = [];
    let notesQuestions = [];
    let starredQuestions = [];

    if (topics.length > 0) {
      await this.validateTopics(topics);
    }
    /* Fetch questions which are starred */
    if (starred) {
      starredQuestionCount = Math.floor(questionCount / 2);
      starredQuestions = await ExamDal.FetchExamStarredQuestions(
        topics,
        starredQuestionCount,
        userId,
      );
    }

    /* Fetch questions which have notes */
    if (notes) {
      notesQuestionCount = Math.floor(questionCount / 2);
      notesQuestions = await ExamDal.FetchExamNotesQuestions(
        topics,
        notesQuestionCount,
        userId,
      );
    }

    let fetchedQuestions = [...starredQuestions, ...notesQuestions];
    fetchedQuestions = this.removeDuplicates(fetchedQuestions);
    const fetchedQuestionIds = fetchedQuestions.map((item) => item.question_id);
    normalQuestionCount = questionCount - fetchedQuestions.length;

    normalQuestions = preExamId ? await ExamDal.fetchPreExamQuestions(preExamId) : await ExamDal.FetchExamNormalQuestions(
      topics,
      normalQuestionCount,
      userId,
      fetchedQuestionIds,
    );

    let questions = [...fetchedQuestions, ...normalQuestions];
    questions = this.removeDuplicates(questions);
    if (questions.length === 0) {
      throw new CustomError(ERROR_CODES.CANNOT_CREATE_EXAM);
    }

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
      timer,
      starred,
      notes,
      hierarchy,
      questions: processedQuestions,
      ...(preExamId ? { preExamId } : {}),
    });

    return examId;
  }

  static async validateTopics(topics) {
    for (let topic of topics) {
      const topicData = await TagDal.getByIndex('id', topic);
      if (topicData.type !== 'topic')
        throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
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
    await ExamDal.closeExpiredInProgressExams()// This will close exams those are still in-progress even exam time expired
    const query = ExamDal.generateListExamsQuery(params);
    const result = await ExamDal.fetchByQuery(query);
    return result;
  }

  static async getExamById(params) {
    const response = await ExamDal.getExamById(params);
    if (!response) throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    let questions = await this.refreshExamQuestionListv2(
      response.questions.questions,
      response.is_game_mode,
    );
    questions = questions.filter(
      (item) => {
        const { is_pre_exam, timer } = response;
        if (is_pre_exam) {
          return timer
            ? item.isAttemptedCorrect === false
            : item.isAttempted === true && item.isAttemptedCorrect === false;
        }
      
        return timer
          ? item.xp_achieved === 0
          : item.isAttempted === true && item.xp_achieved === 0;
      }
      // (item) => item.isAttempted === true && item.xp_achieved === 0
      // (item) => item.isAttempted === true && item.isAttemptedCorrect === false,
    );
    const updatedQuestions = questions.map((question) => ({
      id: response.id,
      tag_id: question.questionId,
      question_title: question.questionTitle,
      hint: response.is_game_mode ? question.hint : null,
      rationale: response.is_game_mode ? question.rational : null,
      reference: response.is_game_mode ? question.reference : null,
      answer: question.answer,
      hierarchy_types: [
        {
          title: question.domain,
          type: 'domain',
        },
        {
          title: question.category,
          type: 'category',
        },
        {
          title: question.topic,
          type: 'topic',
        },
      ],
      user_note: question.notes.length > 0 ? question.notes : null,
      is_disable: false,
    }));
    const paginated = this.paginateAndSortArray(
      updatedQuestions,
      params.page,
      params.limit,
    );
    return {
      id: response.id,
      title: response.title,
      wrongQuestions: paginated,
      totalRows: updatedQuestions.length,
      ispreExam: response.is_pre_exam,
    };
  }

  static paginateAndSortArray(data, page, limit) {
    page = page ? page * 1 : 1;
    limit = limit ? limit * 1 : 500;
    data.sort((a, b) => a.tag_id - b.tag_id);
    const offset = (page - 1) * limit;
    const paginatedData = data.slice(offset, offset + limit);
    return paginatedData;
  }

  static async examSummary(params) {
    const {examId, userId} = params;
    const response = await ExamDal.getExamSummary(params);
    if (!response) throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    const questions = await this.refreshExamQuestionList(
      response.questions.questions,
      response.is_game_mode,
    );
    let { wrongQuestions ,ispreExam} = await this.getExamById(params);

    const _exam = await ExamDal.getExamById({ examId, userId });
    let examTimeExpired = false;
    if (_exam.timer) {  
      const totalTimeSpentOnExam = (DateTime.utc() - DateTime.fromJSDate(_exam.exam_started_at, { zone: 'utc' })) / 1000  // This is total time(In seconds) user spends on exam from time he started exam
      const totalExamTime = _exam.timer * _exam.question_count // This is total time(In seconds) user choose for an exam
      examTimeExpired = totalTimeSpentOnExam > totalExamTime;
    }
    const correctQuestions = response.is_game_mode
      ? questions.filter(
          (obj) =>
            obj.isAttempted,
        )
      : questions.filter(
          (obj) =>
            obj.isAttempted && obj.isAttemptedCorrect && obj.xp_achieved > 0,
        );

    const stats = await this.prepareDomainStats(questions, examTimeExpired, ispreExam);
    
    let _questions = await this.refreshExamQuestionListv2(
      _exam.questions.questions,
      _exam.is_game_mode,
    );
    const updatedQuestions = _questions.map((question) => ({
      id: response.id,
      tag_id: question.questionId,
      question_title: question.questionTitle,
      hint: response.is_game_mode ? question.hint : null,
      rationale: response.is_game_mode ? question.rational : null,
      reference: response.is_game_mode ? question.reference : null,
      answer: question.answer,
      hierarchy_types: [
        {
          title: question.domain,
          type: 'domain',
        },
        {
          title: question.category,
          type: 'category',
        },
        {
          title: question.topic,
          type: 'topic',
        },
      ],
      user_note: question.notes.length > 0 ? question.notes : null,
      is_disable: false,
    }));
        
    if (examTimeExpired) {
      questions.forEach((question) => {
        if (question.isAttempted === false) {
          const matchedUpdatedQuestion = updatedQuestions.find(
            (q) => q.tag_id === question.questionId
          );
          if (matchedUpdatedQuestion) {
            wrongQuestions.push(matchedUpdatedQuestion);
          }
        }
      });
    }

    let returnObj;
    response.is_game_mode
      ? (returnObj = {
          id: response.id,
          title: response.title,
          scoreProgress: response.progress,
          progress: examTimeExpired ? 100 : (correctQuestions.length / questions.length) * 100,
          xpAchieved: response.xp_achieved,
          totalQuestions: questions.length,
          stats,
          wrongQuestions,
          wrongQuestionsCount: wrongQuestions.length,
        })
      : (returnObj = {
          id: response.id,
          title: response.title,
          progress: examTimeExpired ? 100 : response.progress,
          scoreProgress: (correctQuestions.length / questions.length) * 100,
          xpAchieved: response.xp_achieved,
          totalQuestions: questions.length,
          stats,
          wrongQuestions,
          wrongQuestionsCount: wrongQuestions.length,
        });
    return returnObj;
  }

  static async prepareDomainStats(questions, examTimeExpired, ispreExam) {
    const domains = await TagDal.getAllByIndex('type', 'domain');
    const domainStats = this.transformDomainsData(domains);
    questions.forEach((question) => {
      const { domain, isAttempted, isAttemptedCorrect, xp_achieved } = question;
      if (isAttempted) {
        if ((isAttemptedCorrect && xp_achieved > 0) || (isAttemptedCorrect && ispreExam)) {
          domainStats[domain].correct += 1;
        } else {
          domainStats[domain].incorrect += 1;
        }
      } else if (examTimeExpired) {
        domainStats[domain].incorrect += 1;
      }
    });
    return Object.keys(domainStats).map((domain) => ({
      domain,
      abbreviaiton: domainStats[domain].abbreviation,
      correct: domainStats[domain].correct,
      incorrect: domainStats[domain].incorrect,
    }));
  }

  static transformDomainsData(domains) {
    return domains.reduce((acc, domain) => {
      acc[domain.title] = {
        abbreviation: domain.abbreviation,
        correct: 0,
        incorrect: 0,
      };
      return acc;
    }, {});
  }

  static async retakeExam(params) {
    const examData = await this.getExamDataById(params);
    if (!examData) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    if(examData.timer) {
      throw new CustomError(ERROR_CODES.CANNOT_RETAKE_TIMED_EXAM);
    }
    const title = this.getFormattedTime();
    const requestBody = {
      title: `Retake Exam ${title}`,
      isGameMode: examData.is_game_mode,
      questionCount: examData.question_count,
      starred: examData.starred,
      notes: examData.notes,
      topics: examData.topics ?? [],
      timer: examData.timer,
      preExamId: examData.pre_exam_id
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
    const updatedQuestions = await Promise.all(
      questions.map(async (question) => {
        const _question = await TagDal.getByIndex('id', question.questionId);
        if (!_question) {
          return null;
        }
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
    // Skip this question if not found in the database for pre-exam
    return updatedQuestions.filter(Boolean);
  }

  static async refreshExamQuestionListv2(questions, isGameMode) {
    return await Promise.all(
      questions.map(async (question) => {
        const _question = await TagDal.getByIndex('id', question.questionId);
        let answer = await QuestionOptionDal.getAnswer(question.questionId);
        answer = answer.map((item) => item.answer);
        question.questionTitle = _question.title;
        question.statement = _question.title;
        question.answer = answer;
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
    const response = await ExamDal.deleteExam(params);
    if (!response) throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    return response;
  }

  static async listQuestionsByExam(params) {
    const { examId, userId } = params;
    logger.info(
      `API >> List Exam Questions >> userId: ${userId}, examId: ${examId}, ===========================================`,
    );
    let response = await ExamDal.listQuestionsByExam(params);
    if (!response) throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    const questions = await this.refreshExamQuestionList(
      response.questions.questions,
      response.is_game_mode,
    );
    const shuffledQuestions = shuffleAndReturnList(questions);
    const responseObject = {
      totalQuestions: shuffledQuestions?.length,
      examStartedAt: response.exam_started_at,
      answeredQuestions: response?.answered_questions,
      timer: response.timer,
      progress: response.is_game_mode
        ? (shuffledQuestions?.filter((obj) => obj.isAttemptedCorrect).length /
            shuffledQuestions?.length) *
          100
        : (shuffledQuestions?.filter((obj) => obj.isAttempted).length /
            shuffledQuestions?.length) *
          100,
      correctlyAnsweredQuestions: shuffledQuestions?.filter(
        (obj) => obj.isAttemptedCorrect,
      ),
      incorrectlyAnsweredQuestions: shuffledQuestions?.filter(
        (obj) => obj.isAttempted && !obj.isAttemptedCorrect,
      ),
      notAnsweredQuestions: shuffledQuestions?.filter(
        (obj) => !obj.isAttempted,
      ),
      lessonXp: response?.xp_achieved,
    };
    logger.info(
      `API >> List Exam Questions >> userId: ${userId}, examId: ${examId}, returning totalQuestions: ${responseObject?.totalQuestions}`,
    );
    logger.info(
      `API >> List Exam Questions >> userId: ${userId}, examId: ${examId}, returning answeredQuestions: ${responseObject?.answeredQuestions}`,
    );
    logger.info(
      `API >> List Exam Questions >> userId: ${userId}, examId: ${examId}, returning correctlyAnsweredQuestions: ${responseObject?.correctlyAnsweredQuestions}`,
    );
    logger.info(
      `API >> List Exam Questions >> userId: ${userId}, examId: ${examId}, returning incorrectlyAnsweredQuestions: ${responseObject?.incorrectlyAnsweredQuestions}`,
    );
    logger.info(
      `API >> List Exam Questions >> userId: ${userId}, examId: ${examId}, returning notAnsweredQuestions: ${responseObject?.notAnsweredQuestions}`,
    );
    logger.info(
      `API >> List Exam Questions >> userId: ${userId}, examId: ${examId}, returning lessonXp: ${responseObject?.lessonXp}`,
    );
    logger.info(
      `API >> List Exam Questions >> userId: ${userId}, examId: ${examId}, returning progress: ${responseObject?.progress}`,
    );
    return responseObject;
  }
  static async listPreExams(params) {
    const result = await ExamDal.getPreExams(params);
    return result;
  }
}
module.exports = { ExamService };

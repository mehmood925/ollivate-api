const { TagDal } = require('../dal/tag');
const { CONSTANTS } = require('../constant/constant');
const { getSpacedRepetitionQuestions } = require('../utils/spaceRepitition');
const { shuffleList } = require('../utils/shuffle');
const { uploadFileToS3, deleteFromS3 } = require('../utils/s3BucketConfig');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');

class TagService {
  static async listDomains() {
    return TagDal.getAllByIndex('type', CONSTANTS.DOMAIN);
  }

  static async listDataByParentAndType(params) {
    return TagDal.getDataByParentAndType(params.parentId, params.type);
  }

  static async listQuestionsByLesson(params) {
    const { lessonId, userId } = params;
    const lesson = await TagDal.getByIndex('id', lessonId);
    let spacedRepititionLimit = 0;
    if (lesson.title !== 'Lesson 1') spacedRepititionLimit = 2;
    if (lesson.lesson_version === 'revised') spacedRepititionLimit = 10;
    const newQuestions = await TagDal.listQuestionsByLesson(lessonId);
    const { spacedRepititionQuestions, length } =
      await getSpacedRepetitionQuestions(userId, spacedRepititionLimit);
    if (lesson.lesson_version === 'revised') {
      await TagDal.updateById(lessonId, [
        {
          column: 'total_no_of_questions',
          value: length,
        },
        {
          column: 'lesson_xp',
          value: length * 20,
        },
      ]);
    }
    const result = [...newQuestions, ...spacedRepititionQuestions];
    const questions = {};

    result.forEach((row) => {
      if (!questions[row.question_id]) {
        questions[row.question_id] = {
          questionId: row.question_id,
          questionTitle: row.question_title,
          metadataId: row.metadata_id,
          questionType: row.question_type,
          statement: row.statement,
          xpLinked: row.xp_linked,
          imageUrl: row.image_url,
          metadataStatus: row.metadata_status,
          hint: row.hint,
          rational: row.rational,
          questionVersion: row.question_version,
          options: [],
          answers: [],
        };
      }

      if (row.option_id) {
        questions[row.question_id].options.push({
          optionId: row.option_id,
          optionText: row.option_text,
        });
        shuffleList(questions[row.question_id].options);
      }

      if (row.answer_id) {
        questions[row.question_id].answers.push({
          answerId: row.answer_id,
          answerOptionId: row.answer_option_id,
          answerText: row.answer_option_text,
        });
      }
    });

    const sortedQuestions = Object.values(questions).sort((a, b) => {
      if (a.questionVersion === 'new' && b.questionVersion !== 'new') {
        return -1;
      }
      if (a.questionVersion !== 'new' && b.questionVersion === 'new') {
        return 1;
      }
      return 0;
    });

    return sortedQuestions;
  }

  static async listLevelsAndLessons(params) {
    const levels = await TagDal.getLevelsWithStatus(
      params.topicId,
      params.user.id,
    );
    const lessons = await TagService.getLessonsByLevels(levels, params);

    const levelsWithLessons = TagService.processLevelsAndLessons(
      lessons,
      levels,
    );
    const dashboardStats = await TagService.processDomainProgress(params);
    const userStats = {
      streakDays: params.user.streak_days,
      xpAchieved: params.user.xp_achieved,
    };
    return {
      levelsWithLessons,
      dashboardStats,
      userStats,
    };
  }

  static async processDomainProgress(params) {
    const stats = await TagDal.getTopicHierarchyAndCompletionDetails(
      params.topicId,
      params.user.id,
    );
    /* eslint-disable camelcase */
    const {
      topic_title,
      category_title,
      domain_title,
      domain_answer_count,
      domain_total_questions,
    } = stats;

    let completionPercentage = 0;
    if (domain_total_questions > 0) {
      completionPercentage =
        (domain_answer_count / domain_total_questions) * 100;
    }
    const dashboardStats = {
      topicTitle: topic_title,
      categoryTitle: category_title,
      domainTitle: domain_title,
      completionPercentage,
    };
    /* eslint-enable camelcase */
    return dashboardStats;
  }

  static processLevelsAndLessons(lessons, levels) {
    const lessonsByLevel = lessons.reduce((acc, lesson) => {
      if (!acc[lesson.parent_id]) {
        acc[lesson.parent_id] = [];
      }
      acc[lesson.parent_id].push(lesson);
      return acc;
    }, {});

    const levelsWithLessons = levels.map((level) => ({
      ...level,
      lessons: lessonsByLevel[level.tag_id] || [],
    }));
    return levelsWithLessons;
  }

  static async getLessonsByLevels(levels, params) {
    const levelIds = levels.map((level) => level.tag_id);
    const lessons = await TagDal.getLessonsByLevel(levelIds, params.user.id);
    return lessons;
  }

  static async createDomain(req) {
    const name = req.query.name;
    const loggedUser = req.headers.loggedUser;
    const existingDomain = await TagDal.getByIndex('title', name);
    if (existingDomain) {
      throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
    if (!req.file) {
      throw new CustomError(ERROR_CODES.FILE_NOT_FOUND);
    }
    const url = await uploadFileToS3(req.file);

    const domain = await TagDal.create({
      title: name,
      tag_search_index: name,
      type: CONSTANTS.DOMAIN,
      parent_id: null,
      total_no_of_questions: 0,
      format: null,
      status: 'active',
      icon: url,
      question_version: null,
      question_code: null,
      lesson_version: null,
      lesson_xp: null,
      created_by: loggedUser.id,
      updated_by: loggedUser.id,
    });
    return domain;
  }

  static async updateDomain(req) {
    const loggedUser = req.headers.loggedUser;
    const { id, name, status } = req.query;
    const domain = await TagDal.getByIndex('id', id);
    if (domain.title !== name) {
      const existingDomain = await TagDal.getByIndex('title', name);
      if (existingDomain) throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
    let url = domain.icon;
    if (req.file) {
      await deleteFromS3(url);
      url = await uploadFileToS3(req.file);
    }
    let tagSearchIndex = domain.tag_search_index.split('-');
    await TagDal.updateById(id, [
      {
        column: 'title',
        value: name,
      },
      {
        column: 'tag_search_index',
        value: `${name}${tagSearchIndex[1] ? '-' + tagSearchIndex[1] : ''}${tagSearchIndex[2] ? '-' + tagSearchIndex[2] : ''}`,
      },
      {
        column: 'status',
        value: status,
      },
      {
        column: 'icon',
        value: url,
      },
      {
        column: 'updated_by',
        value: loggedUser.id,
      },
    ]);
    return true;
  }

  static async listConsoleDomains(params) {
    const query = this.generateQuery(params);
    const result = await TagDal.fetchByQuery(query);
    return result;
  }

  static generateQuery(params) {
    const page = params.page || 1;
    const limit = params.limit || 10;
    const filters = params.filters || {};
    const name = filters.name;
    const status = filters.status;
    const createdBy = filters.createdBy;
    const fromDate = filters.fromDate;
    const toDate = filters.toDate;
    const offset = (page - 1) * limit;
    let baseQuery = 'SELECT * FROM tag';
    const whereClauses = [];
    if (name) whereClauses.push(`title LIKE '%${name}%'`);
    if (status) whereClauses.push(`status = '${status}'`);
    if (createdBy !== null && createdBy !== undefined)
      whereClauses.push(`created_by = ${createdBy}`);
    if (fromDate && toDate)
      whereClauses.push(`created_at BETWEEN '${fromDate}' AND '${toDate}'`);
    else if (fromDate) whereClauses.push(`created_at >= '${fromDate}'`);
    else if (toDate) whereClauses.push(`created_at <= '${toDate}'`);
    if (whereClauses.length > 0)
      baseQuery += ' WHERE ' + whereClauses.join(' AND ');
    baseQuery += ` LIMIT ${limit} OFFSET ${offset}`;
    return baseQuery;
  }
}

module.exports = { TagService };

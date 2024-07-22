const { TagDal } = require('../dal/tag');
const { CONSTANTS } = require('../constant/constant');
const { getSpacedRepetitionQuestions } = require('../utils/spaceRepitition');
const { shuffleList } = require('../utils/shuffle');
const { uploadFileToS3, deleteFromS3 } = require('../utils/s3BucketConfig');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { UserDal } = require('../dal');
const { QuestionOptionDal } = require('../dal/questionOption');
const { QuestionAnswerDal } = require('../dal/questionAnswer');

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

    const levelsWithSortedLessons = levels.map((level) => ({
      ...level,
      lessons: lessonsByLevel[level.tag_id] || [],
    }));

    levelsWithSortedLessons.sort((a, b) =>
      a.tag_title.localeCompare(b.tag_title),
    );

    levelsWithSortedLessons.forEach((level) => {
      level.lessons.sort((a, b) => a.tag_title.localeCompare(b.tag_title));
    });
    return levelsWithSortedLessons;
  }

  static async getLessonsByLevels(levels, params) {
    const levelIds = levels.map((level) => level.tag_id);
    const lessons = await TagDal.getLessonsByLevel(levelIds, params.user.id);
    return lessons;
  }

  static async createDomain(req) {
    const { name } = req.query;
    const { loggedUser } = req.headers;
    const existingDomain = await TagDal.getDomainByName(name);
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
      status: CONSTANTS.ACTIVE,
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

  static async listConsoleDomains(params) {
    params.type = CONSTANTS.DOMAIN;
    const query = TagDal.generateListConsoleTagsQuery(params);
    let result = await TagDal.fetchByQuery(query);
    result.rows = await Promise.all(
      result.rows.map(async (tag) => {
        if (tag.type === CONSTANTS.DOMAIN) {
          if (tag.icon) {
            const res = tag.icon?.split('_9e550abf5adb_');
            tag.file_name = res[1];
          } else {
            tag.file_name = null;
          }
        }
        if (tag.created_by) {
          tag.created_by = await UserDal.getNameById(tag.created_by);
        }
        if (tag.updated_by) {
          tag.updated_by = await UserDal.getNameById(tag.updated_by);
        }
        return tag;
      }),
    );

    return result;
  }

  static async getDomainById(params) {
    const result = await TagDal.getDomainById(params.id);
    if (result) {
      const res = result.icon?.split('_9e550abf5adb_');
      result.file_name = res[1];
    }
    return result;
  }

  static async updateDomain(req) {
    const { loggedUser } = req.headers;
    const { id, name, status } = req.query;
    const domain = await TagDal.getDomainById(id);
    if (domain.title !== name) {
      const existingDomain = await TagDal.getDomainByName(name);
      if (existingDomain) throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
    let url = domain.icon;
    if (req.file) {
      await deleteFromS3(url);
      url = await uploadFileToS3(req.file);
    }
    await TagDal.updateById(id, [
      {
        column: 'title',
        value: name,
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

  static async createCategory(params) {
    const { name, domainId, loggedUser } = params;
    const existingCategory = await TagDal.getCategoryByName(name);
    if (existingCategory) {
      throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
    const domain = await TagDal.getDomainById(domainId);
    if (!domain) {
      throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
    }
    const category = await TagDal.create({
      title: name,
      tag_search_index: name,
      type: CONSTANTS.CATEGORY,
      parent_id: domainId,
      total_no_of_questions: 0,
      format: null,
      status: CONSTANTS.ACTIVE,
      icon: null,
      question_version: null,
      question_code: null,
      lesson_version: null,
      lesson_xp: null,
      created_by: loggedUser.id,
      updated_by: loggedUser.id,
    });
    return category;
  }

  static async listConsoleCategories(params) {
    params.type = CONSTANTS.CATEGORY;
    const query = TagDal.generateListConsoleTagsQuery(params);
    const result = await TagDal.fetchByQuery(query);
    return result;
  }

  static async getFilterDropdownData(params) {
    params.page = 1;
    params.limit = 100;
    let domainsDropdown = null;
    let categoryDropdown = null;
    const adminList = await UserDal.listAllAdmins(params);
    const status = [CONSTANTS.ACTIVE, CONSTANTS.INACIVE];
    const creationTimeRange = await TagDal.getFirstAndLastEntry(params);
    const titles = await TagDal.getDropdownTitles(params);
    if (params.type === CONSTANTS.CATEGORY) {
      domainsDropdown = await TagDal.getDropdownTitles({
        ...params,
        type: CONSTANTS.DOMAIN,
      });
    }
    if (params.type === CONSTANTS.TOPIC) {
      categoryDropdown = await TagDal.getDropdownTitles({
        ...params,
        type: CONSTANTS.CATEGORY,
      });
    }
    return {
      consoleManagementType: params.type,
      titles,
      status,
      domainsDropdown,
      categoryDropdown,
      adminList,
      creationTimeRange,
    };
  }

  static async getCategoryById(params) {
    const result = await TagDal.getCategoryById(params.id);
    return result;
  }

  static async updateCategory(params) {
    const { id, name, status, domainId, loggedUser } = params;
    const category = await TagDal.getCategoryById(id);
    if (category.title !== name) {
      const existingCategory = await TagDal.getCategoryByName(name);
      if (existingCategory)
        throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
    if (domainId !== category.domain_id) {
      const domain = await TagDal.getDomainById(domainId);
      if (!domain) {
        throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
      }
    }
    await TagDal.updateById(id, [
      {
        column: 'title',
        value: name,
      },
      {
        column: 'status',
        value: status,
      },
      {
        column: 'parent_id',
        value: domainId,
      },
      {
        column: 'updated_by',
        value: loggedUser.id,
      },
    ]);
    return true;
  }

  static async createTopic(params) {
    const { name, categoryId, loggedUser } = params;
    const existingTopic = await TagDal.getTopicByName(name);
    if (existingTopic) {
      throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
    const category = await TagDal.getCategoryById(categoryId);
    if (!category) {
      throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
    }
    const topic = await TagDal.create({
      title: name,
      tag_search_index: name,
      type: CONSTANTS.TOPIC,
      parent_id: categoryId,
      total_no_of_questions: 0,
      format: null,
      status: CONSTANTS.ACTIVE,
      icon: null,
      question_version: null,
      question_code: null,
      lesson_version: null,
      lesson_xp: null,
      created_by: loggedUser.id,
      updated_by: loggedUser.id,
    });
    return topic;
  }

  static async listConsoleTopics(params) {
    params.type = CONSTANTS.TOPIC;
    const query = TagDal.generateListConsoleTagsQuery(params);
    const result = await TagDal.fetchByQuery(query);
    return result;
  }

  static async getTopicById(params) {
    const result = await TagDal.getTopicById(params.id);
    return result;
  }

  static async updateTopic(params) {
    const { id, name, status, categoryId, loggedUser } = params;
    const topic = await TagDal.getTopicById(id);
    if (topic.title !== name) {
      const eistingTopic = await TagDal.getTopicByName(name);
      if (eistingTopic) throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
    if (categoryId !== topic.parent_id) {
      const category = await TagDal.getCategoryById(categoryId);
      if (!category) {
        throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
      }
    }
    await TagDal.updateById(id, [
      {
        column: 'title',
        value: name,
      },
      {
        column: 'status',
        value: status,
      },
      {
        column: 'parent_id',
        value: categoryId,
      },
      {
        column: 'updated_by',
        value: loggedUser.id,
      },
    ]);
    return true;
  }

  static async listConsoleQuestions(params) {
    const query = TagDal.generateListQuestionsQuery(params);
    const result = await TagDal.fetchByQuery(query);
    return result;
  }

  static async getQuestionsFilterDropdownData() {
    const params = {
      page: 1,
      limit: 100,
      type: CONSTANTS.QUESTION,
    };
    const status = [CONSTANTS.ACTIVE, CONSTANTS.INACIVE];
    const questionTypes = [CONSTANTS.MCQ];
    const creationTimeRange = await TagDal.getFirstAndLastEntry(params);
    const questions = await TagDal.getDropdownTitles(params);
    params.type = CONSTANTS.TOPIC;
    const topics = await TagDal.getDropdownTitles(params);
    return {
      consoleManagementType: CONSTANTS.QUESTION,
      questions,
      topics,
      status,
      creationTimeRange,
      questionTypes,
    };
  }

  static async getQuestionById(params) {
    const questionDetails = await TagDal.getQuestionById(params.id);
    if (questionDetails) {
      if (questionDetails.icon) {
        const res = questionDetails.icon?.split('_9e550abf5adb_');
        questionDetails.file_name = res[1]; // eslint-disable-line prefer-destructuring
      }
      const optionsResult = await QuestionOptionDal.getOptions(params.id);
      const answerResult = await QuestionAnswerDal.getAnswers(params.id);
      questionDetails.options = optionsResult;
      questionDetails.answers = answerResult;
    }
    return questionDetails;
  }
}

module.exports = { TagService };

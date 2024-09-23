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
const { QuestionMetaDataDal } = require('../dal/questionMetaData');
const {
  QuestionResponseSummaryDal,
} = require('../dal/questionResponseSummary');
const { OptionResponseSummaryDal } = require('../dal/optionResponseSummary');
const { UserTagDal } = require('../dal/userTag');

class TagService {
  static async listDomains(loggedUser) {
    return TagDal.getAllByIndex('type', CONSTANTS.DOMAIN, loggedUser.role);
  }

  static async listDataByParentAndType(params) {
    return TagDal.getDataByParentAndType(
      params.parentId,
      params.type,
      params.user.role,
    );
  }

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

  static async listQuestionsByLesson(params) {
    const { lessonId, userId } = params;
    const lesson = await TagDal.getByIndex('id', lessonId);

    const level = await TagDal.getByIndex('id', lesson.parent_id);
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

    const tagSearchIndex = `${tags[0]}-${tags[1]}-${tags[2]}`;
    let spacedRepititionLimit = 0;
    if (lesson.title !== 'Lesson 1') spacedRepititionLimit = 2;
    if (lesson.lesson_version === 'revised') spacedRepititionLimit = 10;
    const newQuestions = await TagDal.listQuestionsByLesson(lessonId);
    const { spacedRepititionQuestions, length } =
      await getSpacedRepetitionQuestions({
        userId,
        tagSearchIndex,
        spacedRepititionLimit,
      });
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
    const userTagLesson = await UserTagDal.getDataByUserAndTagId({
      tagId: lessonId,
      userId,
    });
    if (!userTagLesson) {
      await UserTagDal.create({
        user_id: userId,
        tag_id: lessonId,
        parent_id: lesson.parent_id,
        status: 'in-progress',
        total_questions: length,
        tag_type: 'lesson',
        user_answer_count: 0,
      });
    }
    const userTagLevel = await UserTagDal.getDataByUserAndTagId({
      tagId: lesson.parent_id,
      userId,
    });
    if (!userTagLevel) {
      const level = await TagDal.getByIndex('id', lesson.parent_id);
      const directChildren = await TagDal.getDirectChildren({ id: level.id });
      await UserTagDal.create({
        user_id: userId,
        tag_id: lesson.parent_id,
        parent_id: level.parent_id,
        status: 'in-progress',
        total_questions: length,
        tag_type: 'level',
        user_answer_count: 0,
        direct_dependents: directChildren,
        completed_direct_dependents: 0,
      });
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

  static async userStats(params) {
    return {
      streakDays: params.user.streak_days,
      xpAchieved: params.user.xp_achieved,
    };
  }

  static async processDomainProgress(params) {
    const stats = await TagDal.getTopicHierarchyAndCompletionDetails(
      params.topicId,
      params.user.id,
    );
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
    let domainObj = {
      title: name,
      tag_search_index: name,
      type: CONSTANTS.DOMAIN,
      parent_id: null,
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
    };
    if (req.file) domainObj.icon = await uploadFileToS3(req.file);
    const domain = await TagDal.create(domainObj);
    return domain;
  }

  static async listConsoleDomains(params) {
    params.type = CONSTANTS.DOMAIN;
    const query = TagDal.generateListConsoleTagsQuery(params);
    const result = await TagDal.fetchByQuery(query);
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
      result.file_name = res ? res[1] : null;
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
      if (url) await deleteFromS3(url);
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
    result.rows = await Promise.all(
      result.rows.map(async (tag) => {
        if (tag.created_by) {
          tag.created_by = await UserDal.getNameById(tag.created_by);
        }
        if (tag.updated_by) {
          tag.updated_by = await UserDal.getNameById(tag.updated_by);
        }
        tag.parent = await TagDal.getNameById(tag.parent_id);
        return tag;
      }),
    );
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
    if (domainId !== category.parent_id) {
      const toDomain = await TagDal.getDomainById(domainId);
      if (!toDomain) {
        throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
      }
      const fromDomain = await TagDal.getDomainById(category.parent_id);
      if (!fromDomain) {
        throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
      }
      await TagDal.updateById(toDomain.id, [
        {
          column: 'total_no_of_questions',
          value:
            toDomain.total_no_of_questions + category.total_no_of_questions,
        },
      ]);
      await TagDal.updateById(fromDomain.id, [
        {
          column: 'total_no_of_questions',
          value:
            fromDomain.total_no_of_questions - category.total_no_of_questions,
        },
      ]);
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
    result.rows = await Promise.all(
      result.rows.map(async (tag) => {
        if (tag.created_by) {
          tag.created_by = await UserDal.getNameById(tag.created_by);
        }
        if (tag.updated_by) {
          tag.updated_by = await UserDal.getNameById(tag.updated_by);
        }
        tag.parent = await TagDal.getNameById(tag.parent_id);
        return tag;
      }),
    );
    return result;
  }

  static async getTopicById(params) {
    const result = await TagDal.getTopicById(params.id);
    const topicAncestors = await TagDal.getTopicAncestors(result.parent_id);
    return { ...result, ...topicAncestors };
  }

  static async checkTopicTitle(params) {
    const { name } = params;
    if (topic.title !== name) {
      const existingTopic = await TagDal.getTopicByName(name);
      if (existingTopic) throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
  }

  static async updateTopicScenario(params) {
    const { categoryId } = params;
    const toCategory = await TagDal.getCategoryById(categoryId);
    if (!toCategory) {
      throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
    }
    const fromCategory = await TagDal.getCategoryById(topic.parent_id);
    if (!fromCategory) {
      throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
    }
    await TagDal.updateById(toCategory.id, [
      {
        column: 'total_no_of_questions',
        value: toCategory.total_no_of_questions + topic.total_no_of_questions,
      },
    ]);
    await TagDal.updateById(fromCategory.id, [
      {
        column: 'total_no_of_questions',
        value: fromCategory.total_no_of_questions - topic.total_no_of_questions,
      },
    ]);
    return { toCategory, fromCategory };
  }

  static async updateTopicCrossScenario(params) {
    const { toCategory, fromCategory, topic } = params;
    const toDomain = await TagDal.getDomainById(toCategory.parent_id);
    if (!toDomain) {
      throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
    }
    const fromDomain = await TagDal.getDomainById(fromCategory.parent_id);
    if (!fromDomain) {
      throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
    }
    await TagDal.updateById(toDomain.id, [
      {
        column: 'total_no_of_questions',
        value: toDomain.total_no_of_questions + topic.total_no_of_questions,
      },
    ]);
    await TagDal.updateById(fromDomain.id, [
      {
        column: 'total_no_of_questions',
        value: fromDomain.total_no_of_questions - topic.total_no_of_questions,
      },
    ]);
  }

  static async updateTopic(params) {
    const { id, name, status, categoryId, loggedUser } = params;
    const topic = await TagDal.getTopicById(id);
    if (categoryId !== topic.parent_id) {
      const { toCategory, fromCategory } =
        await this.updateTopicScenario(params);
      if (fromCategory.parent_id !== toCategory.parent_id) {
        await this.updateTopicCrossScenario({
          toCategory,
          fromCategory,
          topic,
        });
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
      type: CONSTANTS.QUESTION,
    };
    const status = [CONSTANTS.ACTIVE, CONSTANTS.INACIVE];
    const questionTypes = [CONSTANTS.MCQ];
    const creationTimeRange = await TagDal.getFirstAndLastEntry(params);
    const questions = await TagDal.getAllDropdownTitles(params);
    params.type = CONSTANTS.TOPIC;
    const topics = await TagDal.getAllDropdownTitles(params);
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
        questionDetails.file_name = res[1];
      }
      const optionsResult = await QuestionOptionDal.getOptions(params.id);
      const answerResult = await QuestionAnswerDal.getAnswers(params.id);
      questionDetails.options = optionsResult;
      questionDetails.answers = answerResult;
    }
    return questionDetails;
  }

  static async createQuestion(params, loggedUser) {
    await TagService.validateQuestionExistance(params);
    const lastLevel = await TagDal.getLastLevelByTopicId(params.topicId);
    const lessonId = await TagService.finalizeLevelAndLesson(lastLevel, params);
    const question = await TagService.handleTag(params, lessonId, loggedUser);
    TagService.handleQuestionMetaData(question, params);
    const optionsData = await TagService.handleAllOptions(params, question);

    TagService.handleQuestionResponseSummary(question);

    await TagService.handleOptionResponseSummary(optionsData, question);
    await TagDal.updateQuestionCount(lessonId);
    TagDal.updateLessonXP(lessonId);
    return question;
  }

  static async finalizeLevelAndLesson(lastLevel, params) {
    let levelId;
    let lessonId;
    if (!lastLevel) {
      ({ levelId, lessonId } =
        await TagService.createFirstLevelAndLesson(params));
      await TagService.createRevisedLesson(levelId);
    } else {
      levelId = lastLevel.id;
      const lessons = await TagDal.getLessonByLevelId(lastLevel.id);
      const newLessonCount = lessons?.length || 0;
      if (newLessonCount === 3) {
        if (lessons[0].total_no_of_questions === 8) {
          const levelTitle = TagService.createLevelAndLessonTitle(
            'Level',
            lastLevel.title,
          );
          ({ levelId } = await TagService.createNextLevelAndLesson(
            levelTitle,
            params,
          ));
          await TagService.createRevisedLesson(levelId);
        }
        lessonId = lessons[0].id;
      } else if (newLessonCount < 3 && lessons[0].total_no_of_questions < 8) {
        lessonId = lessons[0].id;
      } else {
        const previousLesson = lessons[0];
        const lessonTitle = TagService.createLevelAndLessonTitle(
          'Lesson',
          previousLesson.title,
        );

        lessonId = await TagService.createNewLessonInExistingLevel(
          lessonTitle,
          levelId,
        );
      }
    }
    return lessonId;
  }

  static handleQuestionResponseSummary(question) {
    QuestionResponseSummaryDal.create({
      question_id: question.id,
      question_type: CONSTANTS.NEW,
      total_attempts: 0,
      correct_attempts: 0,
      incorrect_attempts: 0,
      hint_count: 0,
      time_spent: 0,
      report_count: 0,
    });
  }

  static handleQuestionMetaData(question, params) {
    QuestionMetaDataDal.create({
      question_id: question.id,
      question_type: question.format,
      statement: question.title,
      xp_linked: 20,
      image_url: question.icon || null,
      status: CONSTANTS.ACTIVE,
      hint: params.hint,
      rational: params.rational,
      question_version: CONSTANTS.NEW,
      question_code: null,
    });
  }

  static async handleTag(params, lessonId, loggedUser) {
    return TagDal.create({
      title: params.title,
      tag_search_index: params.title,
      type: CONSTANTS.QUESTION,
      parent_id: lessonId,
      format: params.format,
      status: CONSTANTS.ACTIVE,
      icon: params?.url,
      question_version: CONSTANTS.NEW,
      created_by: loggedUser.id,
      question_topic_id: params.topicId,
      total_no_of_questions: 0,
    });
  }

  static async handleOptionResponseSummary(optionsData, question) {
    const optionSummaryPromises = optionsData.map((option) =>
      OptionResponseSummaryDal.create({
        question_id: question.id,
        question_type: CONSTANTS.NEW,
        option_id: option.id,
        option_selected_count: 0,
      }),
    );
    await Promise.all(optionSummaryPromises);
  }

  static async handleAllOptions(params, question) {
    const correctOptions = Array.isArray(params.correctOptions)
      ? params.correctOptions
      : [];
    const otherOptions = Array.isArray(params.otherOptions)
      ? params.otherOptions
      : [];
    const options = [...correctOptions, ...otherOptions];
    const optionsData = await TagService.handleOptionsInsertion(
      options,
      question,
    );
    await TagService.handleCorrectOptionsInsertion(
      params,
      optionsData,
      question,
    );
    return optionsData;
  }

  static async handleCorrectOptionsInsertion(params, optionsData, question) {
    const correctOptionIds = params.correctOptions
      .map((answer) => {
        const option = optionsData.find((opt) => opt.option === answer);
        return option ? option.id : null;
      })
      .filter((id) => id !== null);
    const answerInsertPromises = correctOptionIds.map(async (optionId) => {
      QuestionAnswerDal.create({
        question_id: question.id,
        question_type: question.format,
        option_id: optionId,
      });
    });
    await Promise.all(answerInsertPromises);
  }

  static async handleOptionsInsertion(options, question) {
    const optionInsertPromises = options.map((option) =>
      QuestionOptionDal.create({
        question_id: question.id,
        question_type: question.format,
        option,
        option_selected_count: 0,
      }),
    );
    const optionsData = await Promise.all(optionInsertPromises);
    return optionsData;
  }

  static async createNewLessonInExistingLevel(lessonTitle, levelId) {
    const newLesson = await TagService.createLesson(lessonTitle, levelId);
    return newLesson.id;
  }

  static async createLesson(lessonTitle, levelId) {
    return TagDal.create({
      title: lessonTitle,
      tag_search_index: lessonTitle,
      type: CONSTANTS.LESSON,
      parent_id: levelId,
      status: CONSTANTS.ACTIVE,
      total_no_of_questions: 0,
      icon: null,
      question_version: null,
      question_code: null,
      lesson_version: CONSTANTS.NEW,
      lesson_xp: 0,
      format: null,
      question_topic_id: null,
    });
  }

  static async createNextLevelAndLesson(levelTitle, params) {
    const nextLevel = await TagService.createLevel(levelTitle, params);
    const nextLesson = await TagService.createLesson('Lesson 1', nextLevel.id);
    return { levelId: nextLevel.id, lessonId: nextLesson.id };
  }

  static async createLevel(levelTitle, params) {
    return TagDal.create({
      title: levelTitle,
      tag_search_index: levelTitle,
      type: CONSTANTS.LEVEL,
      parent_id: params.topicId,
      status: CONSTANTS.ACTIVE,
      total_no_of_questions: 0,
      icon: null,
      question_version: null,
      question_code: null,
      lesson_version: null,
      lesson_xp: null,
      format: null,
      question_topic_id: null,
    });
  }

  static async createRevisedLesson(levelId) {
    await TagDal.create({
      title: CONSTANTS.REVISED_LESSON,
      tag_search_index: CONSTANTS.REVISED_LESSON,
      type: CONSTANTS.LESSON,
      parent_id: levelId,
      status: CONSTANTS.ACTIVE,
      total_no_of_questions: 0,
      icon: null,
      question_version: null,
      question_code: null,
      lesson_version: CONSTANTS.REVISED,
      lesson_xp: 0,
      format: null,
      question_topic_id: null,
    });
  }

  static async createFirstLevelAndLesson(params) {
    const newLevel = await TagService.createLevel('Level 1', params);
    const newLesson = await TagService.createLesson('Lesson 1', newLevel.id);
    return { levelId: newLevel.id, lessonId: newLesson.id };
  }

  static async validateQuestionExistance(params) {
    const existingQuestion = await TagDal.getQuestionByName(params.title);
    if (existingQuestion) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_EXISTS);
    }
  }

  static createLevelAndLessonTitle(type, previousTitle) {
    const previousNumber = parseInt(previousTitle.split(' ')[1], 10);
    const newNumber = previousNumber + 1;
    return `${type} ${newNumber}`;
  }

  static async uploadQuestionIcon(req) {
    if (!req.file) {
      throw new CustomError(ERROR_CODES.FILE_NOT_FOUND);
    }
    const url = await uploadFileToS3(req.file);
    return url;
  }

  static async updateQuestionIcon(req) {
    const { questionId, url } = req.query;
    let updatedUrl = '';
    if (url) {
      await deleteFromS3(url);
    }
    if (req.file) {
      updatedUrl = await uploadFileToS3(req.file);
    }
    await TagDal.updateById(questionId, [
      {
        column: 'icon',
        value: updatedUrl,
      },
    ]);
    return updatedUrl;
  }

  static async updateQuestion(params, loggedUser) {
    await TagService.validateQuestionExistance(params);
    const tagUpdates = [];
    const metaDataUpdates = [];
    TagService.updateQuestionTagAndMetaData(
      params,
      loggedUser,
      tagUpdates,
      metaDataUpdates,
    );
    if (tagUpdates.length > 0) {
      await TagDal.updateById(params.questionId, tagUpdates);
    }
    if (metaDataUpdates.length > 0) {
      await QuestionMetaDataDal.updateByQuestionId(
        params.questionId,
        metaDataUpdates,
      );
    }
    await TagService.updateOtherOptions(params);

    await TagService.updateCorrectOptions(params);

    await TagService.updateQuestionTopic(params);

    await TagService.deleteOtherOptions(params);

    await TagService.deleteCorrectOptions(params);

    return true;
  }

  static async deleteCorrectOptions(params) {
    if (
      params.deletedCorrectOptions !== undefined &&
      params.deletedCorrectOptions !== null
    ) {
      const deletedCorrectOptions = params.deletedCorrectOptions.map((id) =>
        Promise.all([
          QuestionAnswerDal.deleteByIndex('option_id', id),
          OptionResponseSummaryDal.deleteByIndex('option_id', id),
          QuestionOptionDal.deleteById(id),
        ]),
      );
      await Promise.all(deletedCorrectOptions);
    }
  }

  static async deleteOtherOptions(params) {
    if (
      params.deletedOtherOptions !== undefined &&
      params.deletedOtherOptions !== null
    ) {
      const deletedOtherOptions = params.deletedOtherOptions.map((id) =>
        Promise.all([
          OptionResponseSummaryDal.deleteByIndex('option_id', id),
          QuestionOptionDal.deleteById(id),
        ]),
      );
      await Promise.all(deletedOtherOptions);
    }
  }

  static async updateQuestionTopic(params) {
    if (params.updatedTopicId !== undefined && params.updatedTopicId !== null) {
      if (params.lessonId === undefined || params.lessonId === null) {
        throw new CustomError(ERROR_CODES.LESSON_ID_REQUIRED);
      }
      await TagDal.decreaseLessonXP(params.lessonId);
      await TagDal.decreaseQuestionCount(params.lessonId);
      const lastLevel = await TagDal.getLastLevelByTopicId(
        params.updatedTopicId,
      );
      const lessonId = await TagService.finalizeLevelAndLesson(lastLevel, {
        topicId: params.updatedTopicId,
      });
      await TagDal.updateById(params.questionId, [
        {
          column: 'parent_id',
          value: lessonId,
        },
        {
          column: 'question_topic_id',
          value: params.updatedTopicId,
        },
      ]);
      TagDal.updateQuestionCount(lessonId);
      TagDal.updateLessonXP(lessonId);
    }
  }

  static updateQuestionTagAndMetaData(
    params,
    loggedUser,
    tagUpdates,
    metaDataUpdates,
  ) {
    if (params.hint !== undefined && params.hint !== null) {
      metaDataUpdates.push({
        column: 'hint',
        value: params.hint,
      });
    }
    if (params.rational !== undefined && params.rational !== null) {
      metaDataUpdates.push({
        column: 'rational',
        value: params.rational,
      });
    }
    if (params.title !== undefined && params.title !== null) {
      tagUpdates.push({
        column: 'title',
        value: params.title,
      });
      metaDataUpdates.push({
        column: 'statement',
        value: params.title,
      });
    }
    if (params.status !== undefined && params.status !== null) {
      tagUpdates.push({
        column: 'status',
        value: params.status,
      });
      metaDataUpdates.push({
        column: 'status',
        value: params.status,
      });
    }
    tagUpdates.push({
      column: 'updated_by',
      value: loggedUser.id,
    });
    return { tagUpdates, metaDataUpdates };
  }

  static async updateCorrectOptions(params) {
    if (params.correctOptions !== undefined && params.correctOptions !== null) {
      const correctOptionsPromises = params.correctOptions.map((option) =>
        option.id !== null && option.id !== undefined
          ? QuestionOptionDal.updateById(option.id, [
              {
                column: 'option',
                value: option.title,
              },
            ])
          : QuestionOptionDal.create({
              question_id: params.questionId,
              option: option.title,
              question_type: params.format,
              option_selected_count: 0,
            }).then((createdOption) => {
              Promise.all([
                OptionResponseSummaryDal.create({
                  question_id: params.questionId,
                  option_selected_count: 0,
                  question_type: params.format,
                  option_id: createdOption.id,
                }),
                QuestionAnswerDal.create({
                  question_id: params.questionId,
                  question_type: params.format,
                  option_id: createdOption.id,
                }),
              ]);
            }),
      );
      await Promise.all(correctOptionsPromises);
    }
  }

  static async updateOtherOptions(params) {
    if (params.otherOptions !== undefined && params.otherOptions !== null) {
      const otherOptionsPromises = params.otherOptions.map((option) =>
        option.id !== null && option.id !== undefined
          ? QuestionOptionDal.updateById(option.id, [
              { column: 'option', value: option.title },
            ])
          : QuestionOptionDal.create({
              question_id: params.questionId,
              option: option.title,
              question_type: params.format,
              option_selected_count: 0,
            }).then((createdOption) =>
              OptionResponseSummaryDal.create({
                question_id: params.questionId,
                option_selected_count: 0,
                question_type: params.format,
                option_id: createdOption.id,
              }),
            ),
      );

      await Promise.all(otherOptionsPromises);
    }
  }

  static async listMapscreenHierarchy(params) {
    const { userId, domainId } = params;
    let tagHierarchy;
    if (domainId) {
      tagHierarchy = await TagDal.getDomainByIdForMapscreen(domainId);
    } else {
      tagHierarchy = await TagDal.getDomains();
    }
    const userTagsData = await UserTagDal.getUserTagsByUserId(userId);
    const mapscreen = await this.mapProgressOnHierarchy({
      domains: tagHierarchy,
      userTagsData,
    });
    return mapscreen;
  }

  static async mapProgressOnHierarchy(params) {
    let { domains, userTagsData } = params;
    await Promise.all(
      domains.map(async (domain) => {
        const domainProgress = userTagsData.find(
          (item) => item.tag_id === domain.id,
        );
        domain.categories = await TagDal.getTagByParentId(domain.id);
        await Promise.all(
          domain.categories.map(async (category) => {
            const categoryProgress = userTagsData.find(
              (item) => item.tag_id === category.id,
            );
            category.topics = await TagDal.getTagByParentId(category.id);
            await Promise.all(
              category.topics.map(async (topic) => {
                const topicProgress = userTagsData.find(
                  (item) => item.tag_id === topic.id,
                );
                topic.levels = await TagDal.getTagByParentId(topic.id);
                await Promise.all(
                  topic.levels.map(async (level) => {
                    const levelProgress = userTagsData.find(
                      (item) => item.tag_id === level.id,
                    );
                    level.lessons = await TagDal.getTagByParentId(level.id);
                    await Promise.all(
                      level.lessons.map(async (lesson) => {
                        const lessonProgress = userTagsData.find(
                          (item) => item.tag_id === lesson.id,
                        );
                        if (lessonProgress) {
                          if (lessonProgress.status === CONSTANTS.COMPLETED) {
                            lesson.progress = 100;
                            lesson.status = CONSTANTS.COMPLETED;
                          } else {
                            lesson.status = 'inProgress';
                            lesson.progress = 0;
                          }
                        } else {
                          lesson.status = 'start';
                          lesson.progress = 0;
                        }
                      }),
                    );
                    if (levelProgress) {
                      if (levelProgress.status === CONSTANTS.COMPLETED) {
                        level.progress = 100;
                      } else {
                        level.status = 'inProgress';
                        level.progress =
                          (levelProgress.completed_direct_dependents /
                            levelProgress.direct_dependents) *
                          100;
                      }
                    } else {
                      level.status = 'start';
                      level.progress = 0;
                    }
                    level.lessons.sort((a, b) => a.id - b.id);
                  }),
                );
                if (topicProgress) {
                  if (topicProgress.status === CONSTANTS.COMPLETED) {
                    topic.status = CONSTANTS.COMPLETED;
                    topic.progress = 100;
                  } else {
                    const achievedTopicProgress = topic.levels.reduce(
                      (sum, obj) => sum + obj.progress,
                      0,
                    );
                    const totalTopicProgress = topic.levels.length * 100;
                    topic.progress =
                      (achievedTopicProgress / totalTopicProgress) * 100;
                    topic.status = 'inProgress';
                  }
                } else {
                  topic.status = 'start';
                  topic.progress = 0;
                }
                topic.levels.sort((a, b) => a.id - b.id);
              }),
            );
            if (categoryProgress) {
              if (category.title === 'Anatomy and Physiology')
                if (categoryProgress.status === CONSTANTS.COMPLETED) {
                  category.progress = 100;
                  category.status = CONSTANTS.COMPLETED;
                } else {
                  const achievedCategoryProgress = category.topics.reduce(
                    (sum, obj) => sum + obj.progress,
                    0,
                  );
                  const totalCategoryProgress = category.topics.length * 100;
                  category.progress =
                    (achievedCategoryProgress / totalCategoryProgress) * 100;
                  category.status = 'inProgress';
                }
            } else {
              category.status = 'start';
              category.progress = 0;
            }

            category.topics.sort((a, b) => a.id - b.id);
          }),
        );
        if (domainProgress) {
          if (domain.title === 'Basic Sciences')
            if (domainProgress.status === CONSTANTS.COMPLETED) {
              domain.progress = 100;
              domain.status = CONSTANTS.COMPLETED;
            } else {
              const achievedDomainProgress = domain.categories.reduce(
                (sum, obj) => sum + obj.progress,
                0,
              );
              const totalDomainProgress = domain.categories.length * 100;
              domain.progress =
                (achievedDomainProgress / totalDomainProgress) * 100;
              domain.status = 'inProgress';
            }
        } else {
          domain.status = 'start';
          domain.progress = 0;
        }

        domain.categories.sort((a, b) => a.id - b.id);
      }),
    );
    domains.sort((a, b) => a.id - b.id);
    return domains;
  }
}

module.exports = { TagService };

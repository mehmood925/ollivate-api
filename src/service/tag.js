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
const { param } = require('../routes/tag');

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

  static async listQuestionsByLesson(params) {
    const { lessonId, userId } = params;
    const lesson = await TagDal.getTagAndTagTagRel(lessonId);
    const tags = lesson.tag_search_index.split('-');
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
    if (lesson.version === 'revised') {
      await TagDal.updateById(lessonId, [
        {
          column: 'total_no_of_questions',
          value: length,
        },
        {
          column: 'linked_xp',
          value: length * 20,
        },
      ]);
      const userTag = await UserTagDal.getDataByUserAndTagId(lessonId, userId);
      if (!userTag) {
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
    }
    const result = [...newQuestions, ...spacedRepititionQuestions];
    const questions = {};

    result.forEach((row) => {
      if (!questions[row.question_id]) {
        questions[row.question_id] = {
          questionId: row.question_id,
          questionTitle: row.question_title,
          //metadataId: row.metadata_id,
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

      if (row.answer_option_text) {
        questions[row.question_id].answers.push({
          answerId: row.answer_option_id,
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

    const existingDomainRel = await TagDal.fetchRelByPathAndType({
      path: name,
      type: CONSTANTS.DOMAIN,
    });
    if (existingDomainRel) {
      throw new CustomError(ERROR_CODES.RECORD_ALREADY_EXISTS_IN_REL);
    }

    let domainObj = {
      title: name,
      type: CONSTANTS.DOMAIN,
      total_no_of_questions: 0,
      status: CONSTANTS.ACTIVE,
      icon: null,
      linked_xp: 0,
      direct_children: 0,
      created_by: loggedUser.id,
      updated_by: loggedUser.id,
    };

    if (req.file) domainObj.icon = await uploadFileToS3(req.file);

    const domain = await TagDal.createDomain(domainObj);

    return domain;
  }

  static async listConsoleDomains(params) {
    params.type = CONSTANTS.DOMAIN;
    const query = TagDal.generateListConsoleDomainsQuery(params);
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
    const category = await TagDal.createCategory({
      category: {
        title: name,
        type: CONSTANTS.CATEGORY,
        total_no_of_questions: 0,
        status: CONSTANTS.ACTIVE,
        icon: null,
        abbreviation: name,
        direct_children: 0,
        linked_xp: 0,
        created_by: loggedUser.id,
        updated_by: loggedUser.id,
      },
      domain,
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

  static async updateCategory(params) {
    const { id, name, status, domainId, loggedUser } = params;
    const category = await TagDal.getCategoryById(id);
    category.record_id = category.id;
    category.id = category.tag_id;

    let tagSearchIndex = category.tag_search_index;
    let tagSearchIndexId = category.tag_search_index_id;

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

      const tags = tagSearchIndex.split('-');
      tagSearchIndex = `${toDomain.title}-${tags[1]}`;
      const tagIds = tagSearchIndexId.split('-');
      tagSearchIndexId = `${toDomain.id}-${tagIds[1]}`;

      await TagDal.updateById(toDomain.id, [
        {
          column: 'total_no_of_questions',
          value:
            toDomain.total_no_of_questions + category.total_no_of_questions,
        },
        {
          column: 'direct_children',
          value: toDomain.direct_children + 1,
        },
      ]);
      await TagDal.updateById(fromDomain.id, [
        {
          column: 'total_no_of_questions',
          value:
            fromDomain.total_no_of_questions - category.total_no_of_questions,
        },
        {
          column: 'direct_children',
          value: toDomain.direct_children - 1,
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
        column: 'updated_by',
        value: loggedUser.id,
      },
    ]);

    await TagDal.updateTagRelById(category.record_id, [
      {
        column: 'parent_id',
        value: domainId,
      },
      {
        column: 'tag_search_index',
        value: tagSearchIndex,
      },
      {
        column: 'tag_search_index_id',
        value: tagSearchIndexId,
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

    const domain = await TagDal.getDomainById(category.parent_id);
    if (!domain) {
      throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
    }

    const topic = await TagDal.createTopic({
      topic: {
        title: name,
        type: CONSTANTS.TOPIC,
        total_no_of_questions: 0,
        status: CONSTANTS.ACTIVE,
        icon: null,
        abbreviation: name,
        linked_xp: 0,
        direct_children: 0,
        created_by: loggedUser.id,
        updated_by: loggedUser.id,
      },
      category,
      domain,
    });
    return topic;
  }

  static async listConsoleTopics(params) {
    params.type = CONSTANTS.TOPIC;
    const query = TagDal.generateListConsoleTagsQuery(params);
    const result = await TagDal.fetchByQuery(query);
    result.rows = await Promise.all(
      result.rows.map(async (tag) => {
        if (tag.created_by !== null && tag.created_by !== undefined) {
          tag.created_by = await UserDal.getNameById(tag.created_by);
        }
        if (tag.updated_by !== null && tag.updated_by !== undefined) {
          tag.updated_by = await UserDal.getNameById(tag.updated_by);
        }
        tag.parent = await TagDal.getNameById(tag.parent_id);
        return tag;
      }),
    );
    return result;
  }

  static async getTopicById(params) {
    let result = await TagDal.getTopicById(params.id);
    const tags = result.tag_search_index_id.split('-');
    const domain = await TagDal.getDomainById(tags[0]);
    const category = await TagDal.getCategoryById(tags[1]);
    result.domain_title = domain.title;
    result.domain_id = domain.id;
    result.category_title = category.title;
    result.category_id = category.tag_id;

    return result;
  }

  static async updateTopicScenario(params) {
    const { categoryId } = params;
    const toCategory = await TagDal.getCategoryById(categoryId);

    if (!toCategory) {
      throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
    }

    const fromCategory = await TagDal.getCategoryById(params.topic.parent_id);
    if (!fromCategory) {
      throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
    }

    await TagDal.updateById(toCategory.tag_id, [
      {
        column: 'total_no_of_questions',
        value:
          toCategory.total_no_of_questions + params.topic.total_no_of_questions,
      },
      {
        column: 'direct_children',
        value: toCategory.direct_children + 1,
      },
    ]);

    await TagDal.updateById(fromCategory.tag_id, [
      {
        column: 'total_no_of_questions',
        value:
          fromCategory.total_no_of_questions -
          params.topic.total_no_of_questions,
      },
      {
        column: 'direct_children',
        value: fromCategory.direct_children - 1,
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

    topic.record_id = topic.id;
    topic.id = id;
    params.topic = topic;

    const category = await TagDal.getCategoryById(categoryId);
    if (!category) {
      throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
    }

    const domain = await TagDal.getDomainById(category.parent_id);
    if (!domain) {
      throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
    }

    let tagSearchIndex = topic.tag_search_index;
    let tagSearchIndexId = topic.tag_search_index_id;

    if (categoryId !== topic.parent_id) {
      const tags = tagSearchIndex.split('-');
      tagSearchIndex = `${domain.title}-${category.title}-${name}`;
      const tagIds = tagSearchIndexId.split('-');
      tagSearchIndexId = `${domain.id}-${categoryId}-${tagIds[2]}`;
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
        column: 'updated_by',
        value: loggedUser.id,
      },
    ]);

    await TagDal.updateTagRelById(topic.record_id, [
      {
        column: 'tag_search_index',
        value: tagSearchIndex,
      },
      {
        column: 'tag_search_index_id',
        value: tagSearchIndexId,
      },
      {
        column: 'parent_id',
        value: categoryId,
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
    const questionWithSearchIndex = await TagDal.getTagAndTagTagRel(params.id);
    const tagSearchIndex = questionWithSearchIndex.tag_search_index.split('-');
    const topicTitle = tagSearchIndex[2];
    const topic = await TagDal.getByIndex('title', topicTitle);
    const questionDetails = await TagDal.getQuestionById(params.id, topic.id);
    if (questionDetails) {
      if (questionDetails.icon) {
        const res = questionDetails.icon?.split('_9e550abf5adb_');
        questionDetails.file_name = res[1];
      }
      const optionsResult = await QuestionOptionDal.getOptions(params.id);
      const answerResult = await QuestionOptionDal.getCorrectOptions(params.id);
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
    await TagService.handleAllOptions(params, question);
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
    const tag = await TagDal.create({
      title: params.title,
      // tag_search_index: params.title,
      type: CONSTANTS.QUESTION,
      // parent_id: lessonId,
      format: params.format,
      status: CONSTANTS.ACTIVE,
      icon: params?.url,
      version: CONSTANTS.NEW,
      created_by: loggedUser.id,
      // question_topic_id: params.topicId,
      total_no_of_questions: 0,
      linked_xp: 20,
      images_url: params.url || null,
      hint: params.hint,
      rationale: params.rational,
    });
    await TagDal.createTagTagRel({
      tag_id: tag.id,
      parent_id: lessonId,
      tag_search_index: params.title,
      type: CONSTANTS.QUESTION,
    });
    return tag;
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
    const optionsData = await TagService.handleOptionsInsertion(
      params.correctOptions,
      params.otherOptions,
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

  static async handleOptionsInsertion(
    correctOptions,
    incorrectOptions,
    question,
  ) {
    const correctOptionInsertPromises = correctOptions.map((option) =>
      QuestionOptionDal.create({
        question_id: question.id,
        question_type: question.format,
        option,
        option_selected_count: 0,
        option_status: CONSTANTS?.CORRECT,
      }),
    );
    const incorrectOptionInsertPromises = incorrectOptions.map((option) =>
      QuestionOptionDal.create({
        question_id: question.id,
        question_type: question.format,
        option,
        option_selected_count: 0,
        option_status: CONSTANTS?.INCORRECT,
      }),
    );
    // Combine both correct and incorrect promises
    const optionInsertPromises = [
      ...correctOptionInsertPromises,
      ...incorrectOptionInsertPromises,
    ];
    const optionsData = await Promise.all(optionInsertPromises);
    return optionsData;
  }

  static async createNewLessonInExistingLevel(lessonTitle, levelId) {
    const newLesson = await TagService.createLesson(lessonTitle, levelId);
    return newLesson.id;
  }

  static async createLesson(lessonTitle, levelId) {
    const lessonTag = await TagDal.create({
      title: lessonTitle,
      //tag_search_index: lessonTitle,
      type: CONSTANTS.LESSON,
      // parent_id: levelId,
      status: CONSTANTS.ACTIVE,
      total_no_of_questions: 0,
      icon: null,
      version: CONSTANTS.NEW,
      code: null,
      linked_xp: 0,
      format: null,
    });
    await TagDal.createTagTagRel({
      tag_id: lessonTag.id,
      parent_id: levelId,
      tag_search_index: lessonTitle,
      type: 'lesson',
    });
    return lessonTag;
  }

  static async createNextLevelAndLesson(levelTitle, params) {
    const nextLevel = await TagService.createLevel(levelTitle, params);
    const nextLesson = await TagService.createLesson('Lesson 1', nextLevel.id);
    return { levelId: nextLevel.id, lessonId: nextLesson.id };
  }

  static async createLevel(levelTitle, params) {
    const levelTag = await TagDal.create({
      title: levelTitle,
      // tag_search_index: levelTitle,
      type: CONSTANTS.LEVEL,
      // parent_id: params.topicId,
      status: CONSTANTS.ACTIVE,
      total_no_of_questions: 0,
      icon: null,
      version: null,
      code: null,
      linked_xp: null,
      format: null,
    });
    await TagDal.createTagTagRel({
      tag_id: levelTag.id,
      parent_id: params.topicId,
      tag_search_index: levelTitle,
      type: 'level',
    });
    return levelTag;
  }

  static async createRevisedLesson(levelId) {
    const lessonTag = await TagDal.create({
      title: CONSTANTS.REVISED_LESSON,
      //tag_search_index: CONSTANTS.REVISED_LESSON,
      type: CONSTANTS.LESSON,
      //parent_id: levelId,
      status: CONSTANTS.ACTIVE,
      total_no_of_questions: 0,
      icon: null,
      question_code: null,
      version: CONSTANTS.REVISED,
      linked_xp: 0,
      format: null,
    });
    await TagDal.createTagTagRel({
      tag_id: lessonTag.id,
      parent_id: levelId,
      tag_search_index: CONSTANTS.REVISED_LESSON,
      type: 'lesson',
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
    TagService.updateQuestionTag(params, loggedUser, tagUpdates);
    if (tagUpdates.length > 0) {
      await TagDal.updateById(params.questionId, tagUpdates);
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
        QuestionOptionDal.deleteById(id),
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
        QuestionOptionDal.deleteById(id),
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

      await TagDal.updateTagTagRelByTagId(params.questionId, [
        {
          column: 'parent_id',
          value: lessonId,
        },
      ]);
      TagDal.updateQuestionCount(lessonId);
      TagDal.updateLessonXP(lessonId);
    }
  }

  static updateQuestionTag(params, loggedUser, tagUpdates) {
    if (params.hint !== undefined && params.hint !== null) {
      tagUpdates.push({
        column: 'hint',
        value: params.hint,
      });
    }
    if (params.rational !== undefined && params.rational !== null) {
      tagUpdates.push({
        column: 'rationale',
        value: params.rational,
      });
    }
    if (params.title !== undefined && params.title !== null) {
      tagUpdates.push({
        column: 'title',
        value: params.title,
      });
    }
    if (params.status !== undefined && params.status !== null) {
      tagUpdates.push({
        column: 'status',
        value: params.status,
      });
    }

    tagUpdates.push({
      column: 'updated_by',
      value: loggedUser.id,
    });
    return { tagUpdates };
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
              {
                column: 'option_status',
                value: CONSTANTS.CORRECT,
              },
            ])
          : QuestionOptionDal.create({
              question_id: params.questionId,
              option: option.title,
              question_type: params.format,
              option_selected_count: 0,
              option_status: CONSTANTS.CORRECT,
              option_selected_count: 0,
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
              { column: 'option_status', value: CONSTANTS.INCORRECT },
            ])
          : QuestionOptionDal.create({
              question_id: params.questionId,
              option: option.title,
              question_type: params.format,
              option_selected_count: 0,
              option_status: CONSTANTS.INCORRECT,
            }),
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
        if (domainProgress) {
          domain.progress = parseFloat(
            (
              (domainProgress.user_answer_count /
                domain.total_no_of_questions) *
              100
            ).toFixed(2),
          );
          if (domain.progress === 100) domain.status = 'completed';
          else domain.status = 'inProgress';
        } else {
          domain.status = 'start';
        }
        domain.categories = await TagDal.getTagByParentId(domain.id);
        await Promise.all(
          domain.categories.map(async (category) => {
            const categoryProgress = userTagsData.find(
              (item) => item.tag_id === category.id,
            );
            if (categoryProgress) {
              category.progress = parseFloat(
                (
                  (categoryProgress.user_answer_count /
                    category.total_no_of_questions) *
                  100
                ).toFixed(2),
              );
              if (category.progress === 100) category.status = 'completed';
              else category.status = 'inProgress';
            } else {
              category.status = 'start';
            }
            category.topics = await TagDal.getTagByParentId(category.id);
            await Promise.all(
              category.topics.map(async (topic) => {
                const topicProgress = userTagsData.find(
                  (item) => item.tag_id === topic.id,
                );
                if (topicProgress) {
                  topic.progress = parseFloat(
                    (
                      (topicProgress.user_answer_count /
                        topic.total_no_of_questions) *
                      100
                    ).toFixed(2),
                  );
                  if (topic.progress === 100) topic.status = 'completed';
                  else topic.status = 'inProgress';
                } else {
                  topic.status = 'start';
                }
                topic.levels = await TagDal.getTagByParentId(topic.id);
                await Promise.all(
                  topic.levels.map(async (level) => {
                    const levelProgress = userTagsData.find(
                      (item) => item.tag_id === level.id,
                    );
                    if (levelProgress) {
                      level.progress = parseFloat(
                        (
                          (levelProgress.user_answer_count /
                            level.total_no_of_questions) *
                          100
                        ).toFixed(2),
                      );
                      if (level.progress === 100) level.status = 'completed';
                      else level.status = 'inProgress';
                    } else {
                      level.status = 'start';
                    }
                    level.lessons = await TagDal.getTagByParentId(level.id);
                    await Promise.all(
                      level.lessons.map(async (lesson) => {
                        const lessonProgress = userTagsData.find(
                          (item) => item.tag_id === lesson.id,
                        );
                        if (lessonProgress) {
                          lesson.progress = parseFloat(
                            (
                              (lessonProgress.user_answer_count /
                                lesson.total_no_of_questions) *
                              100
                            ).toFixed(2),
                          );
                          if (lesson.progress === 100)
                            lesson.status = 'completed';
                          else lesson.status = 'inProgress';
                        } else {
                          lesson.status = 'start';
                        }
                      }),
                    );
                  }),
                );
              }),
            );
          }),
        );
      }),
    );
    return domains;
  }
}

module.exports = { TagService };

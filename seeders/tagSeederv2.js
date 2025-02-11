const path = require('path');
const { CONSTANTS } = require('../src/constant/constant');
const { seedQuestionData } = require('./questionData');
const { TagDal } = require('../src/dal/tag');
const { readJSONFile } = require('../src/utils/common');

const domainsFilePath = path.join(
  __dirname,
  '../',
  'src/data/text/domain_category_topic v5.json',
);
const questionsFilePath = path.join(
  __dirname,
  '../',
  'src/data/text/ollivate json with images v1.json',
);

const prepareLookupTopics = (params) => {
  const { lookupObject } = params;
  let lookupTopics = {};
  Object.entries(lookupObject).forEach(([key, value]) => {
    if (value?.domain.length > 0 && value?.category.length > 0) {
      //if (key.split('.').length >= 1) {
      const domainTitle = value.domain;
      const categoryTitle = value.category;
      const topicTitle = value?.topic || categoryTitle;
      lookupTopics[key] = {
        id: key,
        domain: domainTitle,
        category: categoryTitle,
        topic: topicTitle,
      };
    }
  });
  return lookupTopics;
};

const prepareQuestions = (params) => {
  const { rawQuestions, lookupTopics } = params;
  let questions = [];
  rawQuestions.forEach((question) => {
    if (question.topic_ids.length > 0) {
      let topicId = question.topic_ids[0];
      let topicData = lookupTopics[topicId];
      if (topicData) questions.push(question);
    }
  });
  return questions;
};

const prepareTagQuestionCounts = (params) => {
  const { questions, lookupTopics } = params;
  const questionCounts = {
    domain: {},
    category: {},
    topic: {},
    level: {},
    lesson: {},
  };

  questions.forEach((question) => {
    const topicId = question.topic_ids[0];
    const topicData = lookupTopics[topicId];

    if (!questionCounts.topic[topicId]) {
      questionCounts.topic[topicId] = 0;
    }
    questionCounts.topic[topicId] += 1;

    if (!questionCounts.domain[topicData.domain]) {
      questionCounts.domain[topicData.domain] = 0;
    }
    questionCounts.domain[topicData.domain] += 1;

    if (!questionCounts.category[topicData.category]) {
      questionCounts.category[topicData.category] = 0;
    }
    questionCounts.category[topicData.category] += 1;
  });
  return questionCounts;
};

const prepareStrucutredQuestions = (params) => {
  const { questions, lookupTopics } = params;
  let structuredQuestions = {};
  questions.forEach((question) => {
    let topicId = question.topic_ids[0];
    if (!structuredQuestions[topicId]) {
      structuredQuestions[topicId] = {
        domain: lookupTopics[topicId].domain,
        category: lookupTopics[topicId].category,
        topic: lookupTopics[topicId]?.topic || lookupTopics[topicId].category,
        questions: [question],
      };
    } else {
      structuredQuestions[topicId].questions.push(question);
    }
  });
  return structuredQuestions;
};

const calculateLessonsAndLevels = (params) => {
  const { questionCount } = params;
  const lessonCount = Math.ceil(questionCount / 8);
  const levelCount = Math.ceil(lessonCount / 3);
  return { lessonCount, levelCount };
};

const insertTags = async (params) => {
  let {
    client,
    domainIds,
    categoryIds,
    topicIds,
    levelIds,
    value,
    key,
    createdAt,
    levelIndex,
  } = params;
  let domainId;
  if (!domainIds[value.domain]) {
    const existingDomain = await TagDal.fetchByTypeAndPath({
      client,
      tag_search_index: value.domain.replace(/-/g, ' '),
      type: 'domain',
    });
    domainIds[value.domain.replace(/-/g, ' ')] = existingDomain.id;
  }
  domainId = domainIds[value.domain.replace(/-/g, ' ')];
  let categoryId;
  if (!categoryIds[value.category]) {
    const existingCategory = await TagDal.fetchByTypeAndPath({
      client,
      tag_search_index: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}`,
      type: 'category',
    });
    categoryIds[value.category.replace(/-/g, ' ')] = existingCategory.id;
  }
  categoryId = categoryIds[value.category.replace(/-/g, ' ')];
  let topicId;
  if (!topicIds[key]) {
    const existingTopic = await TagDal.fetchByTypeAndPath({
      client,
      tag_search_index: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}-${value.topic.replace(/-/g, ' ')}`,
      type: 'topic',
    });
    topicIds[key] = existingTopic.id;
  }
  topicId = topicIds[key];
  let levelId;
  const levelTitle = `Level ${levelIndex}`;
  const existingLevel = await TagDal.fetchByTypeAndPath({
    client,
    tag_search_index: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}-${value.topic.replace(/-/g, ' ')}-${levelTitle}`,
    type: 'level',
  });
  if (!existingLevel) {
    levelId = await TagDal.insertLevel({
      client,
      title: levelTitle,
      type: 'level',
      questionCount: 0,
      status: 'active',
      createdAt,
      updatedAt: createdAt,
      linkedXp: 0,
    });
    params.levelCount++;
    await TagDal.insertTagTagRel({
      tagId: levelId,
      parentId: topicId,
      tagSearchIndex: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}-${value.topic.replace(/-/g, ' ')}-${levelTitle}`,
      client,
      type: 'level',
    });
    levelIds[`${key}-level${levelIndex}`] = levelId;
  } else {
    levelIds[`${key}-level${levelIndex}`] = existingLevel.id;
    params.levelXp = 0;
    params.levelId = existingLevel.id;
  }
  return {
    domainId,
    categoryId,
    topicId,
    levelId,
    levelTitle,
    value,
  };
};

const saveQuestion = async (params) => {
  let { client, question, lessonId, topicId, createdAt } = params;
  const existingQuestion = await TagDal.fetchByTypeAndPath({
    client,
    tag_search_index: `${params.value.domain}-${params.value.category}-${params.value.topic}-${params.levelTitle}-${params.lessonTitle}-${question.question_id}`,
    type: 'question',
  });
  if (!existingQuestion) {
    const questionId = await TagDal.insertQuestion({
      client,
      title: question.question.replace(/-/g, ' '),
      type: 'question',
      questionCount: 0,
      status: 'active',
      format: 'M.C.Q',
      version: 'new',
      code: question.question_id,
      createdAt,
      updatedAt: createdAt,
      linked_xp: 20,
      images: question.images.length > 0 ? question.images[0] : '',
    });
    await TagDal.insertTagTagRel({
      tagId: questionId,
      parentId: params.lessonId,
      tagSearchIndex: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${params.lessonTitle}-${question.question_id.replace(/-/g, ' ')}`,
      tagSearchIndexId: `${params.domainId}-${params.categoryId}-${params.topicId}-${params.levelId}-${params.lessonId}-${questionId}`,
      client: params.client,
      type: 'question',
    });
    question.id = questionId;
    question.format = 'M.C.Q';
    await seedQuestionData({
      client,
      createdAt,
      question,
    });
    params.lessonXp += 20;
    params.lessonQuestionCount += 1;
    params.levelQuestionCount += 1;
  } else {
    params.lessonXp += 0;
  }
};

const processQuestions = async (params) => {
  params.lessonIds[
    `${params.key}-level${params.levelIndex}-lesson${params.lessonIndex}`
  ] = params.lessonId;
  const questionChunkSize = Math.min(8, params.questions.length);
  const chunk = params.questions.splice(0, questionChunkSize);
  for (let questionIndex = 0; questionIndex < chunk.length; questionIndex++) {
    params.question = chunk[questionIndex];
    await saveQuestion(params);
  }
  params.levelXp += params.lessonXp;
  params.questionCount = params.lessonQuestionCount;

  await TagDal.updateTagQuestionCount({
    client: params.client,
    questionCount: params.lessonQuestionCount,
    tagId: params.lessonId,
  });
  await TagDal.updateXP(params.client, params.lessonId, params.lessonXp);
  params.value.questions = params.questions;
  return params;
};

const processLessons = async (params) => {
  const lessonTitle = `Lesson ${params.lessonIndex}`;
  let lessonXp = 0;
  let lessonQuestionCount = 0;
  let lessonId;
  const existingLesson = await TagDal.fetchByTypeAndPath({
    client: params.client,
    tag_search_index: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${lessonTitle}`,
    type: 'lesson',
  });
  if (!existingLesson) {
    lessonId = await TagDal.insertLesson({
      client: params.client,
      title: lessonTitle,
      type: 'lesson',
      questionCount: lessonQuestionCount,
      status: 'active',
      version: 'new',
      createdAt: params.createdAt,
      updatedAt: params.createdAt,
    });
    await TagDal.insertTagTagRel({
      tagId: lessonId,
      parentId: params.levelId,
      tagSearchIndex: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${lessonTitle}`,
      tagSearchIndexId: `${params.domainId}-${params.categoryId}-${params.topicId}-${params.levelId}-${lessonId}`,
      client: params.client,
      type: 'lesson',
    });
    params.lessonId = lessonId;
    params.lessonCountForDes++;
  } else {
    params.lessonId = existingLesson.id;
    lessonQuestionCount = existingLesson.total_no_of_questions;
  }
  params.questions = params.value.questions;
  params.lessonId = lessonId;
  params.lessonQuestionCount = lessonQuestionCount;
  params.lessonXp = lessonXp;
  params.lessonTitle = lessonTitle;
  params = await processQuestions(params);
  return params;
};
const insertRevisedLesson = async (params) => {
  const { client, levelId, createdAt } = params;
  const existingLesson = await TagDal.fetchByTypeAndPath({
    client,
    tag_search_index: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${CONSTANTS.REVISED_LESSON}`,
    type: 'lesson',
  });
  if (!existingLesson) {
    lessonId = await TagDal.insertLesson({
      client,
      title: CONSTANTS.REVISED_LESSON,
      type: 'lesson',
      questionCount: 0,
      status: 'active',
      version: 'revised',
      createdAt,
      updatedAt: createdAt,
    });
    await TagDal.insertTagTagRel({
      tagId: lessonId,
      parentId: levelId,
      tagSearchIndex: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${CONSTANTS.REVISED_LESSON}`,
      client: params.client,
      type: 'lesson',
    });
    params.lessonId = lessonId;
    params.lessonCountForDes++;
  }
};

const processHierarchy = async (params) => {
  try {
    params.levelCount = 0;
    let { topicId, levelId, levelTitle, value, domainId, categoryId } =
      await insertTags(params);
    let levelQuestionCount = 0;
    params.lessonCountForDes = 0;
    params.domainId = domainId;
    params.categoryId = categoryId;
    params.topicId = topicId;
    params.levelId = levelId;
    params.levelQuestionCount = levelQuestionCount;
    params.levelTitle = levelTitle;
    params.value = value;
    for (let lessonIndex = 1; lessonIndex <= 1; lessonIndex++) {
      params.lessonIndex = lessonIndex;
      params = await processLessons(params);
    }
    await insertRevisedLesson(params);
    await TagDal.updateTagQuestionCount({
      client: params.client,
      tagId: levelId,
      questionCount: params.levelQuestionCount,
    });
    await TagDal.updateXP(params.client, params.levelId, params.levelXp);
  } catch (error) {
    console.log('error inside process hierarchy');
    console.log(error);
  }
};

const processTags = async (params, newLevelIndex, topicId, topicHash) => {
  let [key, value] = params.question;
  params.key = key;
  params.value = value;
  const questionCount = value.questions.length;

  const { levelCount, lessonCount } = calculateLessonsAndLevels({
    questionCount,
  });
  params.lessonCount = lessonCount;
  params.levelIndex = newLevelIndex;
  const newXp = questionCount * 20;
  await processHierarchy(params);
  params.topicXp += params.levelXp;
  params.levelXp = 0;

  const topicData = await TagDal.getParentId({ id: topicId });
  const category = await TagDal.getParentId({ id: topicData.parent_id });
  const categoryId = topicData.parent_id;
  const domainId = category.parent_id;

  await TagDal.updateXP(params.client, topicId, newXp);
  await TagDal.updateXP(params.client, categoryId, newXp);
  await TagDal.updateXP(params.client, domainId, newXp);

  await TagDal.incrementTotalQuestions({
    client: params.client,
    tagId: topicId,
    questionCount: questionCount,
  });
  await TagDal.incrementTotalQuestions({
    client: params.client,
    tagId: categoryId,
    questionCount: questionCount,
  });
  await TagDal.incrementTotalQuestions({
    client: params.client,
    tagId: domainId,
    questionCount: questionCount,
  });
  params.topicXp = 0;
};

const removeDuplicates = (arr) => {
  const uniqueObjects = new Map();
  arr.forEach((obj) => {
    if (!uniqueObjects.has(obj.question_id)) {
      uniqueObjects.set(obj.question_id, obj);
    }
  });
  return Array.from(uniqueObjects.values());
};
const removeDuplicatesV2 = async (arr) => {
  const uniqueObjects = new Map();
  for (let obj of arr) {
    const newQuestion = await TagDal.getByIndex('code', obj.question_id);
    if (newQuestion?.id && obj.images.length > 0) {
      await TagDal.updateById(newQuestion.id, [
        {
          column: 'icon',
          value: obj.images[0],
        },
      ]);
    }
    if (!newQuestion) uniqueObjects.set(obj.question_id, obj);
  }
  return Array.from(uniqueObjects.values());
};

const seedTagv2 = async (params) => {
  try {
    const { client, createdAt } = params;
    const lookupObject = readJSONFile(domainsFilePath);

    if (!lookupObject) {
      throw new Error(
        `Unable to read domains JSON file at '${domainsFilePath}'`,
      );
    }

    let rawQuestions = readJSONFile(questionsFilePath);
    if (!rawQuestions) {
      throw new Error(
        `Unable to read questions JSON file at '${questionsFilePath}'`,
      );
    }
    rawQuestions = removeDuplicates(rawQuestions);
    rawQuestions = await removeDuplicatesV2(rawQuestions);
    const lookupTopics = prepareLookupTopics({ lookupObject });
    let questions = prepareQuestions({ rawQuestions, lookupTopics });
    const questionCounts = prepareTagQuestionCounts({
      questions,
      lookupTopics,
    });

    let structuredQuestions = prepareStrucutredQuestions({
      questions,
      lookupTopics,
    });

    const structuredQuestionsArray = Object.entries(structuredQuestions);
    let domainIds = {};
    let categoryIds = {};
    let topicIds = {};
    let levelIds = {};
    let lessonIds = {};
    let domainXp = 0;
    let categoryXp = 0;
    let topicXp = 0;
    let levelXp = 0;

    const param = {
      client,
      createdAt,
      domainIds,
      categoryIds,
      topicIds,
      levelIds,
      lessonIds,
      questionCounts,
      domainXp,
      categoryXp,
      topicXp,
      levelXp,
    };

    if (rawQuestions.length === 0) return true;

    const topicHash = rawQuestions[0].topic_ids[0];
    const lookupTopic = lookupObject[topicHash];
    let topicName = lookupTopic.topic;
    if (!topicName) topicName = lookupTopic.category;

    const tagTopic = await TagDal.getTopicByName(topicName);
    if (!tagTopic) throw new Error(`Topic Could Not Be Found'`);
    const lastLevel = await TagDal.getLastLevelByTopicId(tagTopic.id);
    const newLevelIndex = lastLevel.title.split(' ')[1] * 1 + 1;
    for (let i = 0; i < structuredQuestionsArray.length; i++) {
      param.question = structuredQuestionsArray[i];
      await processTags(param, newLevelIndex, tagTopic.id, topicHash);
    }
  } catch (error) {
    console.log('error inside line 149');
    console.log({ error });
  }
};

module.exports = { seedTagv2 };

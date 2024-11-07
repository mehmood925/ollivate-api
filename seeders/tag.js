const fs = require('fs');
const path = require('path');
const { CONSTANTS } = require('../src/constant/constant');
const { seedQuestionData } = require('./questionData');
const { TagDal } = require('../src/dal/tag');
const { uploadSvgToS3 } = require('../src/utils/s3BucketConfig');
require('../src/utils/logger');

const domainsFilePath = path.join(
  __dirname,
  '../',
  'src/data/text/domain_category_topic v4.json',
);
const questionsFilePath = path.join(
  __dirname,
  '../',
  'src/data/text/combined_questions v4.json',
);

const readJSONFile = (filePath) => {
  try {
    const jsonString = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(jsonString);
  } catch (err) {
    return null;
  }
};

const prepareLookupTopics = (params) => {
  const { lookupObject } = params;
  let lookupTopics = {};
  Object.entries(lookupObject).forEach(([key, value]) => {
    if (key.length >= 5) {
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
      const index = question.assigned_topics.findIndex((topic) =>
        topic.includes(topicId),
      );
      const value = question.assigned_topics[index];
      let _topicId = value.split(' ')[0];
      if (_topicId !== topicId) {
        _topicId = _topicId.slice(0, -1);
        topicId = _topicId;
        question.topic_ids[0] = topicId;
      }
      let topicData = lookupTopics[topicId];
      if (topicData) {
        questions.push(question);
      }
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
    if (!topicData) return;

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

const processTags = async (params) => {
  let [key, value] = params.question;
  params.key = key;
  params.value = value;
  const questionCount = value.questions.length;
  const { levelCount, lessonCount } = calculateLessonsAndLevels({
    questionCount,
  });
  params.lessonCount = lessonCount;
  for (let levelIndex = 1; levelIndex <= levelCount; levelIndex++) {
    params.levelIndex = levelIndex;
    await processHierarchy(params);
  }
};

const processHierarchy = async (params) => {
  let { topicId, levelId, levelTitle, value } = await insertTags(params);

  let levelQuestionCount = 0;
  params.topicId = topicId;
  params.levelId = levelId;
  params.levelQuestionCount = levelQuestionCount;
  params.levelTitle = levelTitle;
  params.value = value;
  for (
    let lessonIndex = 1;
    lessonIndex <=
    Math.min(params.lessonCount - (params.levelIndex - 1) * 3, 3);
    lessonIndex++
  ) {
    params.lessonIndex = lessonIndex;
    params = await processLessons(params);
  }
  await insertRevisedLesson(params);
  await TagDal.updateTagQuestionCount({
    client: params.client,
    tagId: levelId,
    questionCount: params.levelQuestionCount,
  });
};

const processLessons = async (params) => {
  const lessonTitle = `Lesson ${params.lessonIndex}`;
  let lessonXp = 0;
  let lessonQuestionCount = 0;
  let lessonId;
  const existingLesson = await TagDal.fetchByTypeAndPath({
    client: params.client,
    tag_search_index: `${params.value.domain}-${params.value.category}-${params.value.topic}-${params.levelTitle}-${lessonTitle}`,
    type: 'lesson',
  });
  if (!existingLesson) {
    lessonId = await TagDal.insertLesson({
      client: params.client,
      title: lessonTitle,
      tag_search_index: `${params.value.domain}-${params.value.category}-${params.value.topic}-${params.levelTitle}-${lessonTitle}`,
      type: 'lesson',
      parentId: params.levelId,
      questionCount: lessonQuestionCount,
      status: 'active',
      lessonVersion: 'new',
      createdAt: params.createdAt,
      updatedAt: params.createdAt,
    });
    params.lessonId = lessonId;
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

const insertTags = async (params) => {
  let {
    client,
    domainIds,
    categoryIds,
    topicIds,
    levelIds,
    value,
    key,
    questionCounts,
    createdAt,
    levelIndex,
  } = params;
  let domainId;
  if (!domainIds[value.domain]) {
    const existingDomain = await TagDal.fetchByTypeAndPath({
      client,
      tag_search_index: value.domain,
      type: 'domain',
    });
    if (!existingDomain) {
      const iconSearchIndex = `${value.domain.replace(/\s+/g, '').toLowerCase()}.svg`;
      let url = undefined
      const result = await checkIcon({ client, iconSearchIndex });
      if(result !== undefined) {
        url = result?.url
      }
      if (!url) {
        url = await saveIcon({ client, iconSearchIndex });
      }
      domainId = await TagDal.insertDomain({
        client,
        title: value.domain,
        tag_search_index: value.domain,
        icon: url,
        type: 'domain',
        questionCount: questionCounts.domain[value.domain],
        status: 'active',
        createdAt,
        updatedAt: createdAt,
      });
      domainIds[value.domain] = domainId;
    } else {
      domainIds[value.domain] = existingDomain.id;
    }
  }
  domainId = domainIds[value.domain];
  let categoryId;
  if (!categoryIds[value.category]) {
    const existingCategory = await TagDal.fetchByTypeAndPath({
      client,
      tag_search_index: `${value.domain}-${value.category}`,
      type: 'category',
    });
    if (!existingCategory) {
      let iconSearchIndex =
        `${value.domain}${value.category}`.replace(/\s+/g, '').toLowerCase() +
        '.svg';
      if (iconSearchIndex.includes('/')) {
        iconSearchIndex = iconSearchIndex.replace('/', ':');
      }
      let url = undefined
      const result = await checkIcon({ client, iconSearchIndex });
      if(result !== undefined) {
        url = result?.url
      }
      if (!url) {
        url = await saveIcon({ client, iconSearchIndex });
      }
      categoryId = await TagDal.insertCategoryOrTopic({
        client,
        title: value.category,
        tag_search_index: `${value.domain}-${value.category}`,
        icon: url,
        type: 'category',
        parentId: domainId,
        questionCount: questionCounts.category[value.category],
        status: 'active',
        createdAt,
        updatedAt: createdAt,
      });
      categoryIds[value.category] = categoryId;
    } else {
      categoryIds[value.category] = existingCategory.id;
    }
  }
  categoryId = categoryIds[value.category];
  let topicId;
  if (!topicIds[key]) {
    const existingTopic = await TagDal.fetchByTypeAndPath({
      client,
      tag_search_index: `${value.domain}-${value.category}-${value.topic}`,
      type: 'topic',
    });
    if (!existingTopic) {
      const iconSearchIndex = `topic.svg`;
      let url = undefined
      const result = await checkIcon({ client, iconSearchIndex });
      if(result !== undefined) {
         url  = result?.url
      }
      if (!url) {
        url = await saveIcon({ client, iconSearchIndex });
      }
      topicId = await TagDal.insertCategoryOrTopic({
        client,
        title: value.topic,
        tag_search_index: `${value.domain}-${value.category}-${value.topic}`,
        icon: url,
        type: 'topic',
        parentId: categoryId,
        questionCount: questionCounts.topic[key],
        status: 'active',
        createdAt,
        updatedAt: createdAt,
      });
      topicIds[key] = topicId;
    } else {
      topicIds[key] = existingTopic.id;
    }
  }
  topicId = topicIds[key];
  let levelId;
  const levelTitle = `Level ${levelIndex}`;
  const existingLevel = await TagDal.fetchByTypeAndPath({
    client,
    tag_search_index: `${value.domain}-${value.category}-${value.topic}-${levelTitle}`,
    type: 'level',
  });
  if (!existingLevel) {
    levelId = await TagDal.insertLevel({
      client,
      title: levelTitle,
      tag_search_index: `${value.domain}-${value.category}-${value.topic}-${levelTitle}`,
      type: 'level',
      parentId: topicId,
      questionCount: 0,
      status: 'active',
      createdAt,
      updatedAt: createdAt,
    });
    levelIds[`${key}-level${levelIndex}`] = levelId;
  } else {
    levelIds[`${key}-level${levelIndex}`] = existingLevel.id;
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

const insertRevisedLesson = async (params) => {
  const { client, levelId, createdAt } = params;
  const existingLesson = await TagDal.fetchByTypeAndPath({
    client,
    tag_search_index: `${params.value.domain}-${params.value.category}-${params.value.topic}-${params.levelTitle}-${CONSTANTS.REVISED_LESSON}`,
    type: 'lesson',
  });
  if (!existingLesson) {
    await TagDal.insertLesson({
      client,
      title: CONSTANTS.REVISED_LESSON,
      tag_search_index: `${params.value.domain}-${params.value.category}-${params.value.topic}-${params.levelTitle}-${CONSTANTS.REVISED_LESSON}`,
      type: 'lesson',
      parentId: levelId,
      questionCount: 0,
      status: 'active',
      lessonVersion: 'revised',
      createdAt,
      updatedAt: createdAt,
    });
  }
};

const calculateLessonsAndLevels = (params) => {
  const { questionCount } = params;
  const lessonCount = Math.ceil(questionCount / 8);
  const levelCount = Math.ceil(lessonCount / 3);
  return { lessonCount, levelCount };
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
    params.lessonQuestionCount++;
    params.levelQuestionCount++;
    params.lessonXp += 20;
  }
  params.questionCount = params.lessonQuestionCount;
  await TagDal.updateTagQuestionCount({
    client: params.client,
    questionCount: params.lessonQuestionCount,
    tagId: params.lessonId,
  });
  await TagDal.updateLessonXP(params.client, params.lessonId, params.lessonXp);
  params.value.questions = params.questions;
  return params;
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
      title: question.question,
      tag_search_index: `${params.value.domain}-${params.value.category}-${params.value.topic}-${params.levelTitle}-${params.lessonTitle}-${question.question_id}`,
      type: 'question',
      parentId: lessonId,
      questionCount: 0,
      status: 'active',
      questionType: 'M.C.Q',
      questionVersion: 'new',
      questionTopicId: topicId,
      questionCode: question.question_id,
      createdAt,
      updatedAt: createdAt,
    });
    question.id = questionId;
    question.format = 'M.C.Q';
    await seedQuestionData({
      client,
      createdAt,
      question,
    });
  }
};

const seedTag = async (params) => {
  try {
    const { client, createdAt } = params;
    const lookupObject = readJSONFile(domainsFilePath);

    if (!lookupObject) {
      throw new Error(
        `Unable to read domains JSON file at '${domainsFilePath}'`,
      );
    }

    const rawQuestions = readJSONFile(questionsFilePath);
    if (!rawQuestions) {
      throw new Error(
        `Unable to read questions JSON file at '${questionsFilePath}'`,
      );
    }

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
    const param = {
      client,
      createdAt,
      domainIds,
      categoryIds,
      topicIds,
      levelIds,
      lessonIds,
      questionCounts,
    };
    for (let i = 0; i < structuredQuestionsArray.length; i++) {
      param.question = structuredQuestionsArray[i];
      await processTags(param);
    }
  } catch (err) {
    console.log({ err });
  }
};

const checkIcon = async (params) => {
  const { iconSearchIndex, client } = params;
  const query = `SELECT * FROM "icons" WHERE tag_search_index = '${iconSearchIndex}'`;
  const response = await client.query(query);
  return response.rows[0];
};
const saveIcon = async (params) => {
  const { iconSearchIndex, client } = params;
  const url = await uploadSvgToS3({ title: iconSearchIndex });
  const query = `INSERT INTO "icons" ("tag_search_index", "url") VALUES ('${iconSearchIndex}', '${url}') RETURNING *;`;
  await client.query(query);
};

module.exports = { seedTag };

const fs = require('fs');
const path = require('path');
const { CONSTANTS } = require('../src/constant/constant');
const { seedQuestionData } = require('./questionData');
const { TagDal } = require('../src/dal/tag');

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
  let {
    client,
    createdAt,
    domainIds,
    categoryIds,
    topicIds,
    levelIds,
    lessonIds,
    question,
    questionCounts,
  } = params;
  let [key, value] = question;
  const questionCount = value.questions.length;
  const { levelCount, lessonCount } = calculateLessonsAndLevels({
    questionCount,
  });
  for (let levelIndex = 1; levelIndex <= levelCount; levelIndex++) {
    await processHierarchy({
      client,
      domainIds,
      categoryIds,
      topicIds,
      levelIds,
      lessonIds,
      value,
      key,
      questionCounts,
      createdAt,
      levelIndex,
      lessonCount,
    });
  }
};

const processHierarchy = async (params) => {
  let {
    client,
    domainIds,
    categoryIds,
    topicIds,
    levelIds,
    lessonIds,
    value,
    key,
    questionCounts,
    createdAt,
    levelIndex,
    lessonCount,
  } = params;
  let { topicId, levelId } = await insertTags({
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
  });

  let levelQuestionCount = 0;
  for (
    let lessonIndex = 1;
    lessonIndex <= Math.min(lessonCount - (levelIndex - 1) * 3, 3);
    lessonIndex++
  ) {
    await processLessons({
      client,
      domainIds,
      categoryIds,
      topicIds,
      levelIds,
      lessonIds,
      value,
      key,
      questionCounts,
      createdAt,
      levelIndex,
      lessonCount,
      topicId,
      levelId,
      levelQuestionCount,
      lessonIndex,
    });
  }
  await insertRevisedLesson({ client, levelId, createdAt });
  await TagDal.updateTagQuestionCount(client, levelId, levelQuestionCount);
};

const processLessons = async (params) => {
  let {
    client,
    domainIds,
    categoryIds,
    topicIds,
    levelIds,
    lessonIds,
    value,
    key,
    questionCounts,
    createdAt,
    levelIndex,
    lessonCount,
    topicId,
    levelId,
    levelQuestionCount,
    lessonIndex,
  } = params;
  const lessonTitle = `Lesson ${lessonIndex}`;
  let lessonXp = 0;
  let lessonQuestionCount = 0;
  let lessonId;
  // const existingLesson = await TagDal.fetchByNameAndParentId({
  //   client,
  //   title: lessonTitle,
  //   type: 'lesson',
  //   parentId: levelId,
  // });
  // if (!existingLesson) {
  lessonId = await TagDal.insertLesson({
    client,
    title: lessonTitle,
    type: 'lesson',
    parentId: levelId,
    questionCount: 0,
    status: 'active',
    lessonVersion: 'new',
    createdAt,
    updatedAt: createdAt,
  });
  // } else {
  //   lessonId = existingLesson.id;
  // }
  let { resQuestions, resLevelQuestionCount } = await processQuestions({
    key,
    levelIndex,
    lessonIndex,
    questions: value.questions,
    lessonIds,
    client,
    lessonId,
    topicId,
    createdAt,
    lessonQuestionCount,
    levelQuestionCount,
    lessonXp,
  });
  value.questions = resQuestions;
  levelQuestionCount = resLevelQuestionCount;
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
    // const existingDomain = await TagDal.fetchByNameAndType({
    //   client,
    //   title: value.domain,
    //   type: 'domain',
    // });
    // if (!existingDomain) {
    domainId = await TagDal.insertDomain({
      client,
      title: value.domain,
      type: 'domain',
      questionCount: questionCounts.domain[value.domain],
      status: 'active',
      createdAt,
      updatedAt: createdAt,
    });
    domainIds[value.domain] = domainId;
    // } else {
    //   domainIds[value.domain] = existingDomain.id;
    //   domainId = existingDomain.id;
    // }
  }
  domainId = domainIds[value.domain];
  let categoryId;
  if (!categoryIds[value.category]) {
    // const existingCategory = await TagDal.fetchByNameAndType({
    //   client,
    //   title: value.category,
    //   type: 'category',
    // });
    // if (!existingCategory) {
    categoryId = await TagDal.insertCategoryOrTopicOrLevel({
      client,
      title: value.category,
      type: 'category',
      parentId: domainId,
      questionCount: questionCounts.category[value.category],
      status: 'active',
      createdAt,
      updatedAt: createdAt,
    });
    categoryIds[value.category] = categoryId;
    // } else {
    //   categoryIds[value.category] = existingCategory.id;
    //   categoryId = existingCategory.id;
    // }
  }
  categoryId = categoryIds[value.category];
  let topicId;
  if (!topicIds[key]) {
    // const existingTopic = await TagDal.fetchByNameAndType({
    //   client,
    //   title: value.topic,
    //   type: 'topic',
    // });
    // if (!existingTopic) {
    topicId = await TagDal.insertCategoryOrTopicOrLevel({
      client,
      title: value.topic,
      type: 'topic',
      parentId: categoryId,
      questionCount: questionCounts.topic[key],
      status: 'active',
      createdAt,
      updatedAt: createdAt,
    });
    topicIds[key] = topicId;
    // } else {
    //   topicIds[key] = existingTopic.id;
    //   topicId = existingTopic.id;
    // }
  }
  topicId = topicIds[key];
  let levelId;
  const levelTitle = `Level ${levelIndex}`;
  // const existingLevel = await TagDal.fetchByNameAndParentId({
  //   client,
  //   title: levelTitle,
  //   type: 'level',
  //   parentId: topicId,
  // });
  // if (!existingLevel) {
  levelId = await TagDal.insertCategoryOrTopicOrLevel({
    client,
    title: levelTitle,
    type: 'level',
    parentId: topicId,
    questionCount: 0,
    status: 'active',
    createdAt,
    updatedAt: createdAt,
  });
  levelIds[`${key}-level${levelIndex}`] = levelId;
  // } else {
  //   levelIds[`${key}-level${levelIndex}`] = existingLevel.id;
  //   levelId = existingLevel.id;
  // }
  return {
    domainId,
    categoryId,
    topicId,
    levelId,
    levelTitle,
  };
};

const insertRevisedLesson = async (params) => {
  const { client, levelId, createdAt } = params;
  // const existingLesson = await TagDal.fetchByNameAndParentId({
  //   client,
  //   title: CONSTANTS.REVISED_LESSON,
  //   type: 'lesson',
  //   parentId: levelId,
  // });
  // if (!existingLesson) {
  await TagDal.insertLesson({
    client,
    title: CONSTANTS.REVISED_LESSON,
    type: 'lesson',
    parentId: levelId,
    questionCount: 0,
    status: 'active',
    lessonVersion: 'new',
    createdAt,
    updatedAt: createdAt,
  });
  // }
};

const calculateLessonsAndLevels = (params) => {
  const { questionCount } = params;
  const lessonCount = Math.ceil(questionCount / 8);
  const levelCount = Math.ceil(lessonCount / 3);
  return { lessonCount, levelCount };
};

const processQuestions = async (params) => {
  let {
    key,
    levelIndex,
    lessonIndex,
    questions,
    lessonIds,
    client,
    lessonId,
    topicId,
    createdAt,
    lessonQuestionCount,
    levelQuestionCount,
    lessonXp,
  } = params;
  lessonIds[`${key}-level${levelIndex}-lesson${lessonIndex}`] = lessonId;
  const questionChunkSize = Math.min(8, questions.length);
  const chunk = questions.splice(0, questionChunkSize);
  for (let questionIndex = 0; questionIndex < chunk.length; questionIndex++) {
    await saveQuestion({
      client,
      question: chunk[questionIndex],
      lessonId,
      topicId,
      createdAt,
    });
    lessonQuestionCount++;
    levelQuestionCount++;
    lessonXp += 20;
  }
  await TagDal.updateTagQuestionCount(client, lessonId, lessonQuestionCount);
  await TagDal.updateLessonXP(client, lessonId, lessonXp);
  return {
    resQuestions: questions,
    resLevelQuestionCount: levelQuestionCount,
  };
};

const saveQuestion = async (params) => {
  let { client, question, lessonId, topicId, createdAt } = params;
  // const existingQuestion = await TagDal.fetchByQuestionCode({
  //   client,
  //   code: question.question_id,
  // });
  // if (!existingQuestion) {
  const questionId = await TagDal.insertQuestion({
    client,
    title: question.question,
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
  // }
};

const seedTag = async (params) => {
  const { client, createdAt } = params;
  const lookupObject = readJSONFile(domainsFilePath);

  if (!lookupObject) {
    throw new Error(`Unable to read domains JSON file at '${domainsFilePath}'`);
  }

  const rawQuestions = readJSONFile(questionsFilePath);
  if (!rawQuestions) {
    throw new Error(
      `Unable to read questions JSON file at '${questionsFilePath}'`,
    );
  }

  const lookupTopics = prepareLookupTopics({ lookupObject });
  let questions = prepareQuestions({ rawQuestions, lookupTopics });
  const questionCounts = prepareTagQuestionCounts({ questions, lookupTopics });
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

  for (let i = 0; i < structuredQuestionsArray.length; i++) {
    await processTags({
      client,
      createdAt,
      domainIds,
      categoryIds,
      topicIds,
      levelIds,
      lessonIds,
      question: structuredQuestionsArray[i],
      questionCounts,
    });
  }
};

module.exports = { seedTag };

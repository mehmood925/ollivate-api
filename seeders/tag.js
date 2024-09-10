const fs = require('fs');
const path = require('path');
const { CONSTANTS } = require('../src/constant/constant');
const { seedQuestionData } = require('./questionData');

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

const processQuestionsArray = async (params) => {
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
    let { topicId, levelId } = await insertTagsData({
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
      const lessonTitle = `Lesson ${lessonIndex}`;
      let lessonXp = 0;
      let lessonQuestionCount = 0;
      let lessonId;
      const existingLesson = await fetchByNameAndParentId({
        client,
        title: lessonTitle,
        type: 'lesson',
        parentId: levelId,
      });
      if (!existingLesson) {
        lessonId = await insertLesson({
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
      } else {
        lessonId = existingLesson.id;
      }
      let { resQuestions, resresLevelQuestionCount } = await processQuestions({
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
      levelQuestionCount = resresLevelQuestionCount;
    }
    await insertRevisedLesson({ client, levelId, createdAt });
    await updateTagQuestionCount(client, levelId, levelQuestionCount);
  }
};

async function fetchByNameAndType(params) {
  const { client, title, type } = params;
  const query = `SELECT id, title FROM "tag" WHERE title = '${title}' AND type = '${type}'`;
  const response = await client.query(query);
  return response.rows[0];
}

async function fetchByNameAndParentId(params) {
  const { client, title, type, parentId } = params;
  const query = `SELECT id, title FROM "tag" WHERE title = '${title}' AND type = '${type}' AND parent_id = ${parentId}`;
  const response = await client.query(query);
  return response.rows[0];
}

async function fetchByQuestionCode(params) {
  const { client, code } = params;
  const query = `SELECT id, title FROM "tag" WHERE question_code = '${code}'`;
  const response = await client.query(query);
  return response.rows[0];
}

const insertTagsData = async (params) => {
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
    const existingDomain = await fetchByNameAndType({
      client,
      title: value.domain,
      type: 'domain',
    });
    if (!existingDomain) {
      domainId = await insertDomain({
        client,
        title: value.domain,
        type: 'domain',
        questionCount: questionCounts.domain[value.domain],
        status: 'active',
        createdAt,
        updatedAt: createdAt,
      });
      domainIds[value.domain] = domainId;
    } else {
      domainIds[value.domain] = existingDomain.id;
      domainId = existingDomain.id;
    }
  }
  domainId = domainIds[value.domain];
  let categoryId;
  if (!categoryIds[value.category]) {
    const existingCategory = await fetchByNameAndType({
      client,
      title: value.category,
      type: 'category',
    });
    if (!existingCategory) {
      categoryId = await insertCategoryOrTopicOrLevel({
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
    } else {
      categoryIds[value.category] = existingCategory.id;
      categoryId = existingCategory.id;
    }
  }
  categoryId = categoryIds[value.category];
  let topicId;
  if (!topicIds[key]) {
    const existingTopic = await fetchByNameAndType({
      client,
      title: value.topic,
      type: 'topic',
    });
    if (!existingTopic) {
      topicId = await insertCategoryOrTopicOrLevel({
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
    } else {
      topicIds[key] = existingTopic.id;
      topicId = existingTopic.id;
    }
  }
  topicId = topicIds[key];
  let levelId;
  const levelTitle = `Level ${levelIndex}`;
  const existingLevel = await fetchByNameAndParentId({
    client,
    title: levelTitle,
    type: 'level',
    parentId: topicId,
  });
  if (!existingLevel) {
    levelId = await insertCategoryOrTopicOrLevel({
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
  } else {
    levelIds[`${key}-level${levelIndex}`] = existingLevel.id;
    levelId = existingLevel.id;
  }
  return {
    domainId,
    categoryId,
    topicId,
    levelId,
    levelTitle,
  };
};

const insertDomain = async (params) => {
  const { title, type, questionCount, status, createdAt, updatedAt } = params;
  const res = await params.client.query(
    `INSERT INTO "tag" (title, type, total_no_of_questions, status, created_at, updated_at, tag_search_index) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [
      title,
      type,
      questionCount,
      status,
      createdAt,
      updatedAt,
      'tagSearchIndex',
    ],
  );
  return res.rows[0].id;
};

const insertCategoryOrTopicOrLevel = async (params) => {
  const { title, type, parentId, questionCount, status, createdAt, updatedAt } =
    params;
  const res = await params.client.query(
    `INSERT INTO "tag" (title, type, parent_id, total_no_of_questions, status, created_at, updated_at, tag_search_index) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [
      title,
      type,
      parentId,
      questionCount,
      status,
      createdAt,
      updatedAt,
      'tagSearchIndex',
    ],
  );
  return res.rows[0].id;
};

const insertLesson = async (params) => {
  const {
    title,
    type,
    parentId,
    questionCount,
    lessonVersion,
    status,
    createdAt,
    updatedAt,
  } = params;
  const res = await params.client.query(
    `INSERT INTO "tag" (title, type, parent_id, total_no_of_questions, lesson_version, status, created_at, updated_at, tag_search_index) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [
      title,
      type,
      parentId,
      questionCount,
      lessonVersion,
      status,
      createdAt,
      updatedAt,
      'tagSearchIndex',
    ],
  );
  return res.rows[0].id;
};

const insertQuestion = async (params) => {
  const {
    title,
    type,
    parentId,
    questionCount,
    status,
    questionType,
    questionVersion,
    questionTopicId,
    questionCode,
    createdAt,
    updatedAt,
  } = params;
  const res = await params.client.query(
    `INSERT INTO "tag" (title, type, parent_id, total_no_of_questions, status, format, question_version, question_topic_id, question_code, created_at, updated_at, tag_search_index) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [
      title,
      type,
      parentId,
      questionCount,
      status,
      questionType,
      questionVersion,
      questionTopicId,
      questionCode,
      createdAt,
      updatedAt,
      'tagSearchIndex',
    ],
  );
  return res.rows[0].id;
};

const insertRevisedLesson = async (params) => {
  const { client, levelId, createdAt } = params;
  const existingLesson = await fetchByNameAndParentId({
    client,
    title: CONSTANTS.REVISED_LESSON,
    type: 'lesson',
    parentId: levelId,
  });
  if (!existingLesson) {
    await insertLesson({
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
  }
};

async function updateTagQuestionCount(client, tagId, questionCount) {
  const query = 'UPDATE tag SET total_no_of_questions = $1 WHERE id = $2';
  const values = [questionCount, tagId];
  await client.query(query, values);
}

async function updateLessonXP(client, tagId, totalXP) {
  const query = 'UPDATE tag SET lesson_xp = $1 WHERE id = $2';
  const values = [totalXP, tagId];
  await client.query(query, values);
}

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
  await updateTagQuestionCount(client, lessonId, lessonQuestionCount);
  await updateLessonXP(client, lessonId, lessonXp);
  return {
    resQuestions: questions,
    resresLevelQuestionCount: levelQuestionCount,
  };
};

const saveQuestion = async (params) => {
  let { client, question, lessonId, topicId, createdAt } = params;
  const existingQuestion = await fetchByQuestionCode({
    client,
    code: question.question_id,
  });
  if (!existingQuestion) {
    const questionId = await insertQuestion({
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
  }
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
    await processQuestionsArray({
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

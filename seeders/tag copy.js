




const fs = require('fs');
const path = require('path');
const { CONSTANTS } = require('../src/constant/constant');

const readJSONFile = (filePath) => {
  try {
    const jsonString = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(jsonString);
  } catch (err) {
    console.error(`Error reading JSON file '${filePath}':`, err);
    return null;
  }
};

const insertDomain = async (params) => {
  const { title, type, questionCount, status, createdAt, updatedAt } = params;
  const res = await params.client.query(
    `INSERT INTO "tag" (title, type, total_no_of_questions, status, created_at, updated_at) 
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [title, type, questionCount, status, createdAt, updatedAt],
  );
  return res.rows[0].id;
};

const insertCategory = async (params) => {
  const { title, type, parentId, questionCount, status, createdAt, updatedAt } =
    params;
  const res = await params.client.query(
    `INSERT INTO "tag" (title, type, parent_id, total_no_of_questions, status, created_at, updated_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [title, type, parentId, questionCount, status, createdAt, updatedAt],
  );
  return res.rows[0].id;
};

const insertTopic = async (params) => {
  const { title, type, parentId, questionCount, status, createdAt, updatedAt } =
    params;
  const res = await params.client.query(
    `INSERT INTO "tag" (title, type, parent_id, total_no_of_questions, status, created_at, updated_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [title, type, parentId, questionCount, status, createdAt, updatedAt],
  );
  return res.rows[0].id;
};

const insertLevel = async (params) => {
  const { title, type, parentId, questionCount, status, createdAt, updatedAt } =
    params;
  const res = await params.client.query(
    `INSERT INTO "tag" (title, type, parent_id, total_no_of_questions, status, created_at, updated_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [title, type, parentId, questionCount, status, createdAt, updatedAt],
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
    `INSERT INTO "tag" (title, type, parent_id, total_no_of_questions, lesson_version, status, created_at, updated_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [
      title,
      type,
      parentId,
      questionCount,
      lessonVersion,
      status,
      createdAt,
      updatedAt,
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
    `INSERT INTO "tag" (title, type, parent_id, total_no_of_questions, status, question_type, question_version, question_topic_id, question_code, created_at, updated_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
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
    ],
  );
  return res.rows[0].id;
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

// calculate number of lessons and levels
const calculateLessonsAndLevels = (totalQuestions) => {
  const numLessons = Math.ceil(totalQuestions / 8);
  const numLevels = Math.ceil(numLessons / 3);
  return { numLessons, numLevels };
};

const processRevisedLessonIndex = (
  numLessons,
  levelIndex,
  value,
  actualLevelIndex,
) => {
  const revisedLessonTitle = CONSTANTS.REVISED_LESSON;
  const revisedLessonTagSearchIndex = `${value.tagSearchIndex}-level${actualLevelIndex}-lesson${Math.min(numLessons - levelIndex * 3, 3) + 1}`;
  return { revisedLessonTitle, revisedLessonTagSearchIndex };
};

const handleCounts = (params) => {
  let { questionCounts, topicId, topicData } = params;
  // Count topics
  if (!questionCounts.topic[topicId]) {
    questionCounts.topic[topicId] = 0;
  }
  questionCounts.topic[topicId] += 1;

  // Count domains
  if (!questionCounts.domain[topicData.domain]) {
    questionCounts.domain[topicData.domain] = 0;
  }
  questionCounts.domain[topicData.domain] += 1;

  // Count categories
  if (!questionCounts.category[topicData.category]) {
    questionCounts.category[topicData.category] = 0;
  }
  questionCounts.category[topicData.category] += 1;
};

const lookupFilePath = path.join(
  __dirname,
  '../',
  'src/data/text/domain_category_topic v4.json',
);
const questionsFilePath = path.join(
  __dirname,
  '../',
  'src/data/text/combined_questions v4.json',
);

const prepareTopics = (params) => {
  const topicsData = {};
  const { lookupTable } = params;
  Object.entries(lookupTable).forEach(([key, value]) => {
    if (key.length >= 5) {
      const domainTitle = value.domain;
      const categoryTitle = value.category;
      const topicTitle = value?.topic || categoryTitle;
      if (
        key.includes('.a') ||
        key.includes('.b') ||
        key.includes('.c') ||
        key.includes('.d') ||
        key.includes('.e') ||
        key.includes('.f')
      ) {
        key = key.slice(0, -2);
        value.id = key;
      }
      topicsData[key] = {
        id: key,
        domain: domainTitle,
        category: categoryTitle,
        topic: topicTitle,
      };
    }
  });
  return topicsData;
};

const prepareQuestions = (params) => {
  const { rawQuestions, topicsData } = params;
  let questions = [];
  rawQuestions.forEach((question) => {
    if (question.topic_ids.length === 0) {
      return;
    }
    const topicId = question.topic_ids[0];
    let topicData = topicsData[topicId];
    if (!topicData) {
      return;
    }
    questions.push(question);
    return;
  });
  questions.forEach((question) => {
    if (question.topic_ids.length === 0) {
      throw new Error(`found a question with empty topic_ids array'`);
    }
    const topicId = question.topic_ids[0];
    let topicData = topicsData[topicId];
    if (!topicData) {
      throw new Error(
        `Unable to match topic from lookup table for id '${topicId}'`,
      );
    }
  });
  return questions;
};

const prepareQuestionCounts = (params) => {
  const { topicsData, questions } = params;
  const questionCounts = {
    domain: {},
    category: {},
    topic: {},
    level: {},
    lesson: {},
  };
  questions.forEach((question) => {
    const topicId = question.topic_ids[0];
    let topicData = topicsData[topicId];
    handleCounts({
      questionCounts,
      topicId,
      topicData,
    });
  });
  return questionCounts;
};

const seedTag = async (client, createdAt) => {
  const lookupTable = readJSONFile(lookupFilePath);
  if (!lookupTable)
    throw new Error(
      `Unable to read lookupTable JSON file at '${lookupFilePath}'`,
    );

  const rawQuestions = readJSONFile(questionsFilePath);
  if (!rawQuestions)
    throw new Error(
      `Unable to read questions JSON file at '${questionsFilePath}'`,
    );

  const topicsData = prepareTopics({ lookupTable });
  let questions = prepareQuestions({ rawQuestions, topicsData });

  const questionCounts = prepareQuestionCounts({ topicsData, questions });

  const domainIds = new Map();
  const categoryIds = new Map();
  const topicIds = new Map();
  const levelIds = new Map();
  const lessonIds = new Map();
  for (const [key, value] of Object.entries(topicsData)) {
    await processTopic({
      client,
      createdAt,
      topicsData,
      questions,
      questionCounts,
      domainIds,
      categoryIds,
      topicIds,
      levelIds,
      lessonIds,
      key,
      value,
    });
  }
  console.log('Data insertion complete');
};

const processTopic = async (params) => {
  let {
    client,
    createdAt,
    topicsData,
    questions,
    questionCounts,
    domainIds,
    categoryIds,
    topicIds,
    levelIds,
    lessonIds,
    key,
    value,
  } = params;
  const { domainTitle, categoryTitle, topicTitle } = extractTitles({ value });
  const totalQuestions = adjustKeyAndFetchQuestionCount({
    questionCounts,
    key,
    value,
  });

  const { numLessons, numLevels } = calculateLessonsAndLevels(totalQuestions);
  console.log(`====domainTitle:${domainTitle} categoryTitle:${categoryTitle} topicTitle:${topicTitle} totalQuestions:${totalQuestions} numLessons:${numLessons} numLevels:${numLevels} `)
  const domainId = await getOrInsertDomain({
    client,
    domainIds,
    domainTitle,
    questionCounts,
    createdAt,
  });
  const categoryId = await getOrInsertCategory({
    client,
    categoryIds,
    categoryTitle,
    domainId,
    questionCounts,
    createdAt,
  });
  const topicId = await insertTopic({
    client,
    title: topicTitle,
    type: 'topic',
    parentId: categoryId,
    questionCount: totalQuestions,
    status: 'active',
    createdAt,
    updatedAt: createdAt,
  });
  topicIds.set(key, topicId);
  await processLevels({
    key,
    numLevels,
    numLessons,
    topicId,
    value,
    totalQuestions,
    topicTitle,
    client,
    createdAt,
    topicsData,
    questions,
    questionCounts,
    domainIds,
    categoryIds,
    topicIds,
    levelIds,
    lessonIds,
  });
};

const extractTitles = (params) => {
  const { value } = params;
  const domainTitle = value.domain;
  const categoryTitle = value.category;
  const topicTitle = value?.topic || categoryTitle;
  return { domainTitle, categoryTitle, topicTitle };
};

const adjustKeyAndFetchQuestionCount = (params) => {
  let { questionCounts, key, value } = params;
  let totalQuestions = questionCounts.topic[key];
  if (!totalQuestions) {
    key = key.slice(0, -2);
    value.id = key;
    totalQuestions = questionCounts.topic[key];
  }
  return totalQuestions;
};

const getOrInsertDomain = async (params) => {
  let { client, domainIds, domainTitle, questionCounts, createdAt } = params;
  if (!domainIds.has(domainTitle)) {
    const domainId = await insertDomain({
      client,
      title: domainTitle,
      type: 'domain',
      questionCount: questionCounts.domain[domainTitle],
      status: 'active',
      createdAt,
      updatedAt: createdAt,
    });
    domainIds.set(domainTitle, domainId);
  }
  return domainIds.get(domainTitle);
};

const getOrInsertCategory = async (params) => {
  let {
    client,
    categoryIds,
    categoryTitle,
    domainId,
    questionCounts,
    createdAt,
  } = params;
  if (!categoryIds.has(categoryTitle)) {
    const categoryId = await insertCategory({
      client,
      title: categoryTitle,
      type: 'category',
      parentId: domainId,
      questionCount: questionCounts.category[categoryTitle],
      status: 'active',
      createdAt,
      updatedAt: createdAt,
    });
    categoryIds.set(categoryTitle, categoryId);
  }
  return categoryIds.get(categoryTitle);
};

// const processLevels = async (params) => {
//   let {
//     key,
//     numLevels,
//     numLessons,
//     topicId,
//     value,
//     totalQuestions,
//     topicTitle,
//     client,
//     createdAt,
//     topicsData,
//     questions,
//     topicIds,
//     levelIds,
//     lessonIds,
//   } = params;

//   let currentLessonIndex = 1;
//   let currentQuestionIndex = 0;
//   const questionCounter = { lesson: {} };
//   await Array.from({ length: numLevels }).reduce(
//     async (previousLevelPromise, _, levelIndex) => {
//       await previousLevelPromise;

//       const actualLevelIndex = levelIndex + 1;
//       const levelTitle = `Level ${actualLevelIndex}`;

//       let levelQuestionCount = 0;

//       // Insert level if there are lessons for this level
//       if (currentLessonIndex <= numLessons) {
//         const levelId = await insertLevel({
//           client,
//           title: levelTitle,
//           type: 'level',
//           parentId: topicId,
//           questionCount: 0,
//           status: 'active',
//           createdAt,
//           updatedAt: createdAt,
//         });
//         levelIds.set(`${key}-level${actualLevelIndex}`, levelId);

//         // Insert lessons for the current level
//         await Array.from({
//           length: Math.min(numLessons - levelIndex * 3, 3),
//         }).reduce(async (previousLessonPromise, __, lessonIndex) => {
//           await previousLessonPromise;

//           const actualLessonIndex = lessonIndex + 1;
//           const lessonTitle = `Lesson ${actualLessonIndex}`;

//           // Insert lesson
//           const lessonId = await insertLesson({
//             client,
//             title: lessonTitle,
//             type: 'lesson',
//             parentId: levelId,
//             questionCount: 0,
//             status: 'active',
//             lessonVersion: 'new',
//             createdAt,
//             updatedAt: createdAt,
//           });

//           lessonIds.set(
//             `${key}-level${actualLevelIndex}-lesson${actualLessonIndex}`,
//             lessonId,
//           );

//           const lessonKey = `${key}-level${actualLevelIndex}-lesson${actualLessonIndex}`;

//           if (!questionCounter.lesson[lessonKey]) {
//             questionCounter.lesson[lessonKey] = 0;
//           }

//           let lessonQuestionCount = 0;
//           let lessonXp = 0;
//           const questionInsertPromises = [];
//           const filteredQuestions = questions.filter((question) => {
//             if (question.topic_ids.length === 0) {
//               throw new Error(`found a question with empty topic_ids array'`);
//             }
//             const topicId = question.topic_ids[0];
//             if (!topicId) {
//               throw new Error(`no id found at first index'`);
//             }
//             let topicData = topicsData[topicId];
//             return (
//               topicData &&
//               topicData.topic === topicTitle &&
//               topicData.id === value.id
//             );
//           });

//           if (filteredQuestions.length > 0)
//             while (
//               currentQuestionIndex < totalQuestions &&
//               questionCounter.lesson[lessonKey] < 8
//             ) {
//               const question = filteredQuestions[currentQuestionIndex];

//               const topicId = question.topic_ids[0];
//               if (!topicId) {
//                 console.log({ question });
//                 throw new Error(`no id found at first index'`);
//               }
//               let topicData = topicsData[topicId];
//               if (topicData) {
//                 const insertPromise = insertQuestion({
//                   client,
//                   title: question.question,
//                   type: 'question',
//                   parentId: lessonId,
//                   questionCount: 0,
//                   status: 'active',
//                   questionType: 'M.C.Q',
//                   questionVersion: 'new',
//                   questionTopicId: topicIds.get(topicId),
//                   questionCode: question.question_id,
//                   createdAt,
//                   updatedAt: createdAt,
//                 });
//                 questionInsertPromises.push(insertPromise);
//                 questionCounter.lesson[lessonKey] += 1;
//                 lessonQuestionCount += 1;
//               }
//               currentQuestionIndex += 1;
//               // adding xp as 20. It will be updated when data will be provided by client.
//               lessonXp += 20;
//             }

//           await Promise.all(questionInsertPromises);
//           currentLessonIndex += 1;
//           await updateTagQuestionCount(client, lessonId, lessonQuestionCount);
//           await updateLessonXP(client, lessonId, lessonXp);
//           levelQuestionCount += lessonQuestionCount;
//           await updateTagQuestionCount(client, levelId, levelQuestionCount);

//           return Promise.resolve();
//         }, Promise.resolve());
//         const { revisedLessonTitle, revisedLessonTagSearchIndex } =
//           processRevisedLessonIndex(
//             numLessons,
//             levelIndex,
//             value,
//             actualLevelIndex,
//           );

//         await insertLesson({
//           client,
//           title: revisedLessonTitle,
//           type: 'lesson',
//           parentId: levelId,
//           questionCount: 0,
//           status: 'active',
//           lessonVersion: 'revised',
//           createdAt,
//           updatedAt: createdAt,
//         });
//       }
//       return Promise.resolve();
//     },
//     Promise.resolve(),
//   );
// };

async function processLevels(params) {
  let {
    key,
    numLevels,
    numLessons,
    topicId,
    value,
    totalQuestions,
    topicTitle,
    client,
    createdAt,
    topicsData,
    questions,
    topicIds,
    levelIds,
    lessonIds,
  } = params;

  let currentLessonIndex = 1;
  let currentQuestionIndex = 0;
  console.log(`+++++++ PROCESS_LEVELS key:${key} numLevels:${numLevels} numLessons:${numLessons} topicId:${topicId} totalQuestions:${totalQuestions} topicTitle:${topicTitle} +++++++`)

  for (let levelIndex = 0; levelIndex < numLevels; levelIndex++) {
    console.log(`----FOR_LOOP_levelIndex:${levelIndex}  topicTitle:${topicTitle}----`)
  await processSingleLevel({
      key,
      levelIndex,
      numLessons,
      currentLessonIndex,
      currentQuestionIndex,
      topicId,
      value,
      totalQuestions,
      topicTitle,
      client,
      createdAt,
      topicsData,
      questions,
      topicIds,
      levelIds,
      lessonIds,
    });
  }
}

async function processSingleLevel(params) {
  let {
    key,
    levelIndex,
    numLessons,
    currentLessonIndex,
    currentQuestionIndex,
    topicId,
    value,
    totalQuestions,
    topicTitle,
    client,
    createdAt,
    topicsData,
    questions,
    topicIds,
    levelIds,
    lessonIds,
  } = params;

  const levelTitle = `Level ${levelIndex + 1}`;
  console.log(`+++++++ PROCESS_SINGLE_LEVEL key:${key} levelIndex:${levelIndex} numLessons:${numLessons} currentLessonIndex:${currentLessonIndex} currentQuestionIndex:${currentQuestionIndex} topicId:${topicId} totalQuestions:${totalQuestions} topicTitle:${topicTitle} levelTitle:${levelTitle}+++++++`)
if (currentLessonIndex <= numLessons) {
    let levelQuestionCount = 0;
    const levelId = await insertLevel({
      client,
      title: levelTitle,
      type: 'level',
      parentId: topicId,
      questionCount: 0,
      status: 'active',
      createdAt,
      updatedAt: createdAt,
    });
    levelIds.set(`${key}-level${levelIndex + 1}`, levelId);
    console.log("inserted level in db, levelId ", levelId)
    await processLessons({
      key,
      levelIndex,
      numLessons,
      currentLessonIndex,
      currentQuestionIndex,
      levelId,
      topicId,
      value,
      totalQuestions,
      topicTitle,
      client,
      createdAt,
      topicsData,
      questions,
      topicIds,
      lessonIds,
      levelQuestionCount,
    });
    console.log("PROCESSING REVISED LESSON ")
    await insertRevisedLesson({
      client,
      levelId,
      levelIndex,
      numLessons,
      value,
      createdAt,
    });
  }
}

async function processLessons(params) {
  let {
    key,
    levelIndex,
    numLessons,
    currentLessonIndex,
    currentQuestionIndex,
    levelId,
    topicId,
    value,
    totalQuestions,
    topicTitle,
    client,
    createdAt,
    topicsData,
    questions,
    topicIds,
    lessonIds,
    levelQuestionCount,
  } = params;
  console.log(`+++++++ PROCESS_LESSONS key:${key} levelIndex:${levelIndex} numLessons:${numLessons} currentLessonIndex:${currentLessonIndex} currentQuestionIndex:${currentQuestionIndex} levelId:${levelId} topicId:${topicId} totalQuestions:${totalQuestions} topicTitle:${topicTitle} levelQuestionCount:${levelQuestionCount}+++++++`)
  
  for (
    let lessonIndex = 0;
    lessonIndex < Math.min(numLessons - levelIndex * 3, 3);
    lessonIndex++
  ) {
  console.log(`--FOR_LOOP--lessonIndex:${lessonIndex}---`)
    const lessonId = await insertLesson({
      client,
      title: `Lesson ${lessonIndex + 1}`,
      type: 'lesson',
      parentId: levelId,
      questionCount: 0,
      status: 'active',
      lessonVersion: 'new',
      createdAt,
      updatedAt: createdAt,
    });
    lessonIds.set(
      `${key}-level${levelIndex + 1}-lesson${lessonIndex + 1}`,
      lessonId,
    );
    console.log("inserted lesson in db, lessonId ", lessonId)
    const lessonKey = `${key}-level${levelIndex + 1}-lesson${lessonIndex + 1}`;
  await processQuestions({
      lessonId,
      lessonKey,
      currentQuestionIndex,
      totalQuestions,
      topicTitle,
      value,
      client,
      createdAt,
      topicsData,
      questions,
      topicIds,
      currentLessonIndex,
      levelQuestionCount,
      levelId,
    });
  }
}

async function processQuestions(params) {
  let {
    lessonId,
    lessonKey,
    currentQuestionIndex,
    totalQuestions,
    topicTitle,
    value,
    client,
    createdAt,
    topicsData,
    questions,
    topicIds,
    currentLessonIndex,
    levelQuestionCount,
    levelId,
  } = params;
  console.log(`+++++++ PROCESS_QUESTIONS lessonId:${lessonId} lessonKey:${lessonKey} currentQuestionIndex:${currentQuestionIndex} totalQuestions:${totalQuestions} topicTitle:${topicTitle} currentLessonIndex:${currentLessonIndex} levelQuestionCount:${levelQuestionCount} levelId:${levelId} +++++++`)

  let questionCounter = { lesson: {} };
  let lessonQuestionCount = 0;
  let lessonXp = 0;
  const filteredQuestions = filterQuestionsByTopic({
    questions,
    topicsData,
    topicTitle,
    value,
  });
  console.log(`----questionCounter:${questionCounter} lessonQuestionCount:${lessonQuestionCount} lessonXp:${lessonXp} filteredQuestions:${filteredQuestions.length}`)
  
  let questionInsertPromises = [];
  console.log("starting while loop ")
  if (filteredQuestions.length > 0)
  while (
    currentQuestionIndex < totalQuestions &&
    (questionCounter.lesson[lessonKey] || 0) < 8
  ) {
    const question = filteredQuestions[currentQuestionIndex];
    const insertPromise = insertQuestion({
      client,
      title: question.question,
      type: 'question',
      parentId: lessonId,
      questionCount: 0,
      status: 'active',
      questionType: 'M.C.Q',
      questionVersion: 'new',
      questionTopicId: topicIds.get(question.topic_ids[0]),
      questionCode: question.question_id,
      createdAt,
      updatedAt: createdAt,
    });
    
    questionInsertPromises.push(insertPromise);
    questionCounter.lesson[lessonKey] =
      (questionCounter.lesson[lessonKey] || 0) + 1;
  lessonQuestionCount++;
    currentQuestionIndex++;
    lessonXp += 20;
    console.log(`----questionCounter:${questionCounter} lessonQuestionCount:${lessonQuestionCount} lessonXp:${lessonXp} currentQuestionIndex:${currentQuestionIndex}---`)
 
  }
  console.log("while looop ended ")
  await Promise.all(questionInsertPromises);
  currentLessonIndex++;
  await updateTagQuestionCount(client, lessonId, lessonQuestionCount);
  await updateLessonXP(client, lessonId, lessonXp);
  levelQuestionCount += lessonQuestionCount;
  await updateTagQuestionCount(client, levelId, levelQuestionCount);
  console.log(`----lessonQuestionCount:${lessonQuestionCount} lessonXp:${lessonXp} currentQuestionIndex:${currentQuestionIndex} currentLessonIndex:${currentLessonIndex} levelQuestionCount:${levelQuestionCount}---`)
}

async function insertRevisedLesson({
  client,
  levelId,
  levelIndex,
  numLessons,
  value,
  createdAt,
}) {
  const { revisedLessonTitle } = processRevisedLessonIndex(
    numLessons,
    levelIndex,
    value,
    levelIndex + 1,
  );
  console.log(`+++++++ insertRevisedLesson revisedLessonTitle:${revisedLessonTitle} numLessons:${numLessons} levelIndex:${levelIndex} levelIndex:${levelIndex} value:${value} ++++++`)

  await insertLesson({
    client,
    title: revisedLessonTitle,
    type: 'lesson',
    parentId: levelId,
    questionCount: 0,
    status: 'active',
    lessonVersion: 'revised',
    createdAt,
    updatedAt: createdAt,
  });
}

function filterQuestionsByTopic({ questions, topicsData, topicTitle, value }) {
  return questions.filter((question) => {
    const topicId = question.topic_ids[0];
    if (!topicId) {
      throw new Error(`No id found at first index`);
    }
    const topicData = topicsData[topicId];
    return (
      topicData && topicData.topic === topicTitle && topicData.id === value.id
    );
  });
}

module.exports = { seedTag };


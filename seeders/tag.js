const fs = require('fs');
const path = require('path');
const { CONSTANTS } = require('../src/constant/constant');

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

const insertCategory = async (params) => {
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

const insertTopic = async (params) => {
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

const insertLevel = async (params) => {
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
    // console.error(`Error reading JSON file '${filePath}':`, err);
    return null;
  }
};

// build tag search index
const buildTagSearchIndex = (titles) => titles.filter(Boolean).join('-');

// insert a tag and return the inserted id
// const insertTag = async (
//   client,
//   title,
//   tagSearchIndex,
//   type,
//   parentId,
//   createdAt,
//   questionCount = 0,
//   format = null,
//   status = 'active',
//   questionVersion = null,
//   lessonVersion = null,
//   questionTopicId = null,
//   questionCode = null,
// ) => {
//   const res = await client.query(
//     `INSERT INTO tag (title, tag_search_index, type, parent_id, total_no_of_questions, format, status, question_version,lesson_version, created_at, question_topic_id, question_code)
//        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
//     [
//       title,
//       tagSearchIndex,
//       type,
//       parentId,
//       questionCount,
//       format,
//       status,
//       questionVersion,
//       lessonVersion,
//       createdAt,
//       questionTopicId,
//       questionCode,
//     ],
//   );
//   return res.rows[0].id;
// };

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
    // keys > 5 don't have sub-topic in questions data
    // if (question.topic_ids[0].length > 5) {
    //   modifiedTopicId = question.topic_ids[0].slice(0, -2);
    // }
    const topicData = lookupTopics[topicId];
    if (!topicData) return;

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
  });
  return questionCounts;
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
const calculateLessonsAndLevels = (params) => {
  const { questionCount } = params;
  const lessonCount = Math.ceil(questionCount / 8);
  const levelCount = Math.ceil(lessonCount / 3);
  return { lessonCount, levelCount };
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

const prepareStrucutredQuestions = (params) => {
  const { questions, lookupTopics } = params;
  let structuredQuestions = {};
  questions.forEach((question) => {
    let topicId = question.topic_ids[0];
    if (!structuredQuestions[topicId]) {
      // look for domain, category, topic names in lookup topic table.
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

const prepareLookupTopics = (params) => {
  const { lookupObject } = params;
  let lookupTopics = {};
  Object.entries(lookupObject).forEach(([key, value]) => {
    if (key.length >= 5) {
      const domainTitle = value.domain;
      const categoryTitle = value.category;
      const topicTitle = value?.topic || categoryTitle;
      const tagSearchIndex = buildTagSearchIndex([
        domainTitle,
        categoryTitle,
        topicTitle,
      ]);

      lookupTopics[key] = {
        id: key,
        domain: domainTitle,
        category: categoryTitle,
        topic: topicTitle,
        tagSearchIndex,
      };
    }
  });
  return lookupTopics;
};
// insertion function
const seedTag = async (client, createdAt) => {
  // Paths to JSON files

  const lookupObject = readJSONFile(domainsFilePath);
  if (!lookupObject)
    throw new Error(`Unable to read domains JSON file at '${domainsFilePath}'`);

  const rawQuestions = readJSONFile(questionsFilePath);
  if (!rawQuestions)
    throw new Error(
      `Unable to read questions JSON file at '${questionsFilePath}'`,
    );
  console.log({ raw_questions_length: rawQuestions.length });

  // Build topics data and question counts
  const lookupTopics = prepareLookupTopics({ lookupObject });
  console.log({ lookup_table_length: Object.keys(lookupObject).length });
  console.log({
    lookup_topics_length: Object.keys(lookupTopics).length,
  });

  let questions = prepareQuestions({ rawQuestions, lookupTopics });
  console.log({
    filtered_questions_matched_with_lookup_table_length: questions.length,
  });

  // Initialize question counts
  const questionCounts = prepareTagQuestionCounts({ questions, lookupTopics });

  let structuredQuestions = prepareStrucutredQuestions({
    questions,
    lookupTopics,
  });
  console.log({
    topics_with_questions_more_than_one_lqngth:
      Object.keys(structuredQuestions).length,
  });

  // console.log(structuredQuestions);

  const structuredQuestionsArray = Object.entries(structuredQuestions);
  // console.log(structuredQuestionsArray[0])
  // Insert domains and categories
  // const domainIds = new Map();
  // const categoryIds = new Map();
  // const topicIds = new Map();
  // const levelIds = new Map();
  //  const lessonIds = new Map();
  let domainIds = {};
  let categoryIds = {};
  let topicIds = {};
  let levelIds = {};
  let lessonIds = {};

  async function insertData() {
    // function processRevisedLessonIndex(
    //   lessonCount,
    //   levelIndex,
    //   value,
    // ) {
    //   const revisedLessonTitle = CONSTANTS.REVISED_LESSON;
    //   //const revisedLessonTagSearchIndex = `${value.tagSearchIndex}-level${actualLevelIndex}-lesson${Math.min(numLessons - levelIndex * 3, 3) + 1}`;
    //   return { revisedLessonTitle, revisedLessonTagSearchIndex };
    // }

    //await Promise.all(
    //structuredQuestionsArray.map(async ([key, value]) => {
    for (let i = 0; i < structuredQuestionsArray.length; i++) {
      let [key, value] = structuredQuestionsArray[i];
      /**
          key: 'I.C.3.b',
          value: {
              domain: 'Basic Sciences',
              category: 'Pharmacology',
              topic: 'Sedative/hypnotics',
              questions: [ [Object], [Object], [Object], [Object], [Object] ]
          }
         */
      console.log(
        `=================== TOPIC: ${value.topic} =====================`,
      );
      console.log(`DOMAIN: ${value.domain}`);
      const questionCount = value.questions.length;
      console.log({ questionCount });
      const { levelCount, lessonCount } = calculateLessonsAndLevels({
        questionCount,
      });
      console.log({ levelCount });
      console.log({ lessonCount });
      for (let levelIndex = 1; levelIndex <= levelCount; levelIndex++) {
        console.log(`============ LEVEL INDEX: ${levelIndex} ==============`);
        // Insert domain if not already inserted
        //let questionIndex = 0;
        console.log({ domainIds });
        if (!domainIds[value.domain]) {
          const domainId = await insertDomain({
            client,
            title: value.domain,
            type: 'domain',
            questionCount: questionCounts.domain[value.domain],
            status: 'active',
            createdAt,
            updatedAt: createdAt,
          });
          // await insertTag(
          //   client,
          //   value.domain,
          //   value.domain,
          //   'domain',
          //   null,
          //   createdAt,
          //   questionCounts.domain[value.domain],
          //   null,
          //   'active',
          // );
          console.log(
            `---- added domain ${value.domain} in db with domainId: ${domainId}---`,
          );
          domainIds[value.domain] = domainId;
          console.log(
            `---- added domain ${value.domain} in domainIds set with domainId: ${domainId}---`,
          );
          console.log({ domainIds });
        }
        const domainId = domainIds[value.domain];
        //console.log({domainId})
        // Insert category if not already inserted
        if (!categoryIds[value.category]) {
          const categoryId = await insertCategory({
            client,
            title: value.category,
            type: 'category',
            parentId: domainId,
            questionCount: questionCounts.category[value.category],
            status: 'active',
            createdAt,
            updatedAt: createdAt,
          });
          // await insertTag(
          //   client,
          //   value.category,
          //   value.category,
          //   'category',
          //   domainId,
          //   createdAt,
          //   questionCounts.category[value.category],
          //   null,
          //   'active',
          // );
          categoryIds[value.category] = categoryId;
        }
        const categoryId = categoryIds[value.category];

        // Insert topic
        if (!topicIds[value.topic]) {
          const topicId = await insertTopic({
            client,
            title: value.topic,
            type: 'topic',
            parentId: categoryId,
            questionCount: questionCounts.topic[key],
            status: 'active',
            createdAt,
            updatedAt: createdAt,
          });
          // await insertTag(
          //   client,
          //   value.topic,
          //   value.topic,
          //   'topic',
          //   categoryId,
          //   createdAt,
          //   questionCounts.topic[key],
          //   null,
          //   'active',
          // );
          topicIds[value.topic] = topicId;
        }
        const topicId = topicIds[value.topic];

        const levelTitle = `Level ${levelIndex}`;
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
        // await insertTag(
        //   client,
        //   levelTitle,
        //   levelTitle,
        //   'level',
        //   topicId,
        //   createdAt,
        //   0, // somehow we have to update this counter
        //   null,
        //   'active',
        // );
        levelIds[`${key}-level${levelIndex}`] = levelId;

        for (
          let lessonIndex = 1;
          lessonIndex <= Math.min(lessonCount - (levelIndex - 1) * 3, 3);
          lessonIndex++
        ) {
          const lessonTitle = `Lesson ${lessonIndex}`;
          let lessonXp = 0;
          let lessonQuestionCount = 0;
          // Insert lesson
          const lessonId = await insertLesson({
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
          // await insertTag(
          //   client,
          //   lessonTitle,
          //   lessonTitle,
          //   'lesson',
          //   levelId,
          //   createdAt,
          //   0, // somehow we have to update this counter
          //   null,
          //   'active',
          //   null,
          //   'new',
          // );
          lessonIds[`${key}-level${levelIndex}-lesson${lessonIndex}`] =
            lessonId;
          // const lessonKey = `${key}-level${levelIndex}-lesson${lessonIndex}`;
          //let refQuestionIndex = questionIndex;
          const questionChunkSize = Math.min(8, value.questions.length);
          const chunk = value.questions.splice(0, questionChunkSize);
          for (
            let questionIndex = 0;
            questionIndex < chunk.length;
            questionIndex++
          ) {
            await insertQuestion({
              client,
              title: chunk[questionIndex].question,
              type: 'question',
              parentId: lessonId,
              questionCount: 0,
              status: 'active',
              questionType: 'M.C.Q',
              questionVersion: 'new',
              questionTopicId: topicId,
              questionCode: chunk[questionIndex].question_id,
              createdAt,
              updatedAt: createdAt,
            });
            // insertTag(
            //   client,
            //   chunk[questionIndex].question,
            //   chunk[questionIndex].question,
            //   'question',
            //   lessonId,
            //   createdAt,
            //   0,
            //   'M.C.Q',
            //   'active',
            //   'new',
            //   null,
            //   topicId,
            //   chunk[questionIndex].question_id,
            // );
            lessonQuestionCount++;
            levelQuestionCount++;
            lessonXp += 20;
            //questionCounter.lesson[lessonKey] += 1;
            //lessonQuestionCount += 1;
          }
          await updateTagQuestionCount(client, lessonId, lessonQuestionCount);
          await updateLessonXP(client, lessonId, lessonXp);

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
          // await insertTag(
          //   client,
          //   CONSTANTS.REVISED_LESSON,
          //   CONSTANTS.REVISED_LESSON,
          //   'lesson',
          //   levelId,
          //   createdAt,
          //   0,
          //   null,
          //   'active',
          //   null,
          //   'revised',
          // );
        } // lesson loop ends here

        await updateTagQuestionCount(client, levelId, levelQuestionCount);
      } // level loop ends here
    } //),
    //);
    // Insert levels and lessons dynamically
    // let currentLessonIndex = 1;
    // let currentQuestionIndex = 0;
    // const questionCounter = { lesson: {} };

    //       await Array.from({ length: numLevels }).reduce(
    //         async (previousLevelPromise, _, levelIndex) => {
    //           await previousLevelPromise;

    //           const actualLevelIndex = levelIndex + 1;
    //           const levelTitle = `Level ${actualLevelIndex}`;
    //           const levelTagSearchIndex = `${value.tagSearchIndex}-level${actualLevelIndex}`;
    //           let levelQuestionCount = 0;

    //           // Insert level if there are lessons for this level
    //           if (currentLessonIndex <= numLessons) {
    //             const levelId = await insertTag(
    //               client,
    //               levelTitle,
    //               levelTagSearchIndex,
    //               'level',
    //               topicId,
    //               createdAt,
    //               0,
    //               null,
    //               'active',
    //             );
    //             levelIds.set(`${key}-level${actualLevelIndex}`, levelId);

    //             // Insert lessons for the current level
    //             await Array.from({
    //               length: Math.min(numLessons - levelIndex * 3, 3),
    //             }).reduce(async (previousLessonPromise, __, lessonIndex) => {
    //               await previousLessonPromise;

    //               const actualLessonIndex = lessonIndex + 1;
    //               const lessonTitle = `Lesson ${actualLessonIndex}`;
    //               const lessonTagSearchIndex = `${value.tagSearchIndex}-level${actualLevelIndex}-lesson${actualLessonIndex}`;

    //               // Insert lesson
    //               const lessonId = await insertTag(
    //                 client,
    //                 lessonTitle,
    //                 lessonTagSearchIndex,
    //                 'lesson',
    //                 levelId,
    //                 createdAt,
    //                 0,
    //                 null,
    //                 'active',
    //                 null,
    //                 'new',
    //               );
    //               lessonIds.set(
    //                 `${key}-level${actualLevelIndex}-lesson${actualLessonIndex}`,
    //                 lessonId,
    //               );

    //               const lessonKey = `${key}-level${actualLevelIndex}-lesson${actualLessonIndex}`;
    //               if (!questionCounter.lesson[lessonKey]) {
    //                 questionCounter.lesson[lessonKey] = 0;
    //               }

    //               let lessonQuestionCount = 0;
    //               let lessonXp = 0;
    //               const questionInsertPromises = [];
    //               const filteredQuestions = questions.filter((question) => {
    //                 if (question.topic_ids.length === 0) {
    //                   return false;
    //                 }
    //                 const rawTopicId = question.topic_ids[0];
    //                 const topicIdForQuestion = rawTopicId;
    //                 // keys > 5 don't have sub-topic in questions data
    //                 // if (rawTopicId.length > 5) {
    //                 //   topicIdForQuestion = rawTopicId.slice(0, -2);
    //                 // }

    //                 const topicData = lookupTopics[topicIdForQuestion];
    //                 return (
    //                   topicData &&
    //                   topicData.topic === value.topic &&
    //                   topicData.id === value.id
    //                 );
    //               });

    //               while (
    //                 currentQuestionIndex < totalQuestions &&
    //                 questionCounter.lesson[lessonKey] < 8
    //               ) {
    //                 const question = filteredQuestions[currentQuestionIndex];
    //                 if (question?.topic_ids.length === 0) {
    //                   return false;
    //                 }
    //                 const rawTopicId = question.topic_ids[0];
    //                 const topicIdForQuestion = rawTopicId;
    //                 // keys > 5 don't have sub-topic in questions data
    //                 // if (rawTopicId.length > 5) {
    //                 //   topicIdForQuestion = rawTopicId.slice(0, -2);
    //                 // }

    //                 const topicData = lookupTopics[topicIdForQuestion];
    //                 if (topicData) {
    //                   const insertPromise = insertTag(
    //                     client,
    //                     question.question,
    //                     `${topicData.tagSearchIndex}-level${actualLevelIndex}-lesson${actualLessonIndex}-${question.question}`,
    //                     'question',
    //                     lessonId,
    //                     createdAt,
    //                     0,
    //                     'M.C.Q',
    //                     'active',
    //                     'new',
    //                     null,
    //                     topicId,
    //                     question.question_id,
    //                   );
    //                   questionInsertPromises.push(insertPromise);
    //                   questionCounter.lesson[lessonKey] += 1;
    //                   lessonQuestionCount += 1;
    //                 }
    //                 currentQuestionIndex += 1;
    //                 // adding xp as 20. It will be updated when data will be provided by client.
    //                 lessonXp += 20;
    //               }
    //               await Promise.all(questionInsertPromises);
    //               currentLessonIndex += 1;
    //               await updateTagQuestionCount(
    //                 client,
    //                 lessonId,
    //                 lessonQuestionCount,
    //               );
    //               await updateLessonXP(client, lessonId, lessonXp);
    //               levelQuestionCount += lessonQuestionCount;
    //               await updateTagQuestionCount(
    //                 client,
    //                 levelId,
    //                 levelQuestionCount,
    //               );
    //               return Promise.resolve();
    //             }, Promise.resolve());
    //             const { revisedLessonTitle, revisedLessonTagSearchIndex } =
    //               processRevisedLessonIndex(
    //                 numLessons,
    //                 levelIndex,
    //                 value,
    //                 actualLevelIndex,
    //               );
    //             await insertTag(
    //               client,
    //               revisedLessonTitle,
    //               revisedLessonTagSearchIndex,
    //               'lesson',
    //               levelId,
    //               createdAt,
    //               0,
    //               null,
    //               'active',
    //               null,
    //               'revised',
    //             );
    //           }
    //           return Promise.resolve();
    //         },
    //         Promise.resolve(),
    //       );

    //       return Promise.resolve();
    //     }),
    //   );
  }

  await insertData();
  console.log('Data insertion complete');
};

module.exports = { seedTag };

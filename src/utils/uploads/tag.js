const fs = require('fs');
const { CONSTANTS } = require('../../constant/constant');

const readJSONFile = (filePath) => {
  try {
    const jsonString = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(jsonString);
  } catch (err) {
    return null;
  }
};

const buildTagSearchIndex = (titles) => titles.filter(Boolean).join('-');

const insertTag = async (
  client,
  title,
  tagSearchIndex,
  type,
  parentId,
  createdAt,
  questionCount = 0,
  format = null,
  status = 'active',
  questionVersion = null,
  lessonVersion = null,
  questionTopicId = null,
  questionCode = null,
) => {
  const res = await client.query(
    `INSERT INTO tag (title, tag_search_index, type, parent_id, total_no_of_questions, format, status, question_version,lesson_version, created_at, question_topic_id, question_code) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [
      title,
      tagSearchIndex,
      type,
      parentId,
      questionCount,
      format,
      status,
      questionVersion,
      lessonVersion,
      createdAt,
      questionTopicId,
      questionCode,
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

const calculateLessonsAndLevels = (totalQuestions) => {
  const numLessons = Math.ceil(totalQuestions / 8);
  const numLevels = Math.ceil(totalQuestions / 3);
  return { numLessons, numLevels };
};

async function insertUploadHistory(client, creationTime, totalTagCount) {
  try {
    const queryText = `
      INSERT INTO "upload_history" (creation_time, total_tag_count, status)
      VALUES ($1, $2, $3)
      RETURNING *;
    `;
    const values = [creationTime, totalTagCount, 'in-progress'];
    await client.query(queryText, values);
  } catch (err) {
  }
}

const seedTag = async (
  client,
  lookupFilePath,
  questionsFilePath,
  createdAt,
) => {
  const domains = readJSONFile(lookupFilePath);
  if (!domains)
    throw new Error(`Unable to read domains JSON file at '${lookupFilePath}'`);

  const questions = readJSONFile(questionsFilePath);
  if (!questions)
    throw new Error(
      `Unable to read questions JSON file at '${questionsFilePath}'`,
    );

  const creationTime = Math.floor(createdAt.getTime() / 1000);
  await insertUploadHistory(
    client,
    creationTime,
    questions.length + Object.keys(domains).length,
  );

  const questionCounts = {
    domain: {},
    category: {},
    topic: {},
    level: {},
    lesson: {},
  };

  const topicsData = {};
  Object.entries(domains).forEach(([key, value]) => {
    if (key.length >= 5) {
      const domainTitle = value.domain;
      const categoryTitle = value.category;
      const topicTitle = value?.topic || categoryTitle;
      const tagSearchIndex = buildTagSearchIndex([
        domainTitle,
        categoryTitle,
        topicTitle,
      ]);

      topicsData[key] = {
        id: key,
        domain: domainTitle,
        category: categoryTitle,
        topic: topicTitle,
        tagSearchIndex,
      };
    }
  });

  questions.forEach((question) => {
    if (question.topic_ids.length === 0) return;
    const modifiedTopicId = question.topic_ids[0];
    const topicData = topicsData[modifiedTopicId];
    if (!topicData) return;

    if (!questionCounts.topic[modifiedTopicId]) {
      questionCounts.topic[modifiedTopicId] = 0;
    }
    questionCounts.topic[modifiedTopicId] += 1;

    if (!questionCounts.domain[topicData.domain]) {
      questionCounts.domain[topicData.domain] = 0;
    }
    questionCounts.domain[topicData.domain] += 1;

    if (!questionCounts.category[topicData.category]) {
      questionCounts.category[topicData.category] = 0;
    }
    questionCounts.category[topicData.category] += 1;
  });

  const domainIds = new Map();
  const categoryIds = new Map();
  
  async function insertData() {
    function processRevisedLessonIndex(
      numLessons,
      levelIndex,
      value,
      actualLevelIndex,
    ) {
      const revisedLessonTitle = CONSTANTS.REVISED_LESSON;
      const revisedLessonTagSearchIndex = `${value.tagSearchIndex}-level${actualLevelIndex}-lesson${Math.min(numLessons - levelIndex * 3, 3) + 1}`;
      return { revisedLessonTitle, revisedLessonTagSearchIndex };
    }

    await Object.entries(topicsData).reduce(
      async (previousPromise, [key, value]) => {
        await previousPromise;

        const totalQuestions = questionCounts.topic[key];
        const { numLessons, numLevels } =
          calculateLessonsAndLevels(totalQuestions);

        if (!domainIds.has(value.domain)) {
          const domainId = await insertTag(
            client,
            value.domain,
            value.domain,
            'domain',
            null,
            createdAt,
            questionCounts.domain[value.domain],
            null,
            'active',
          );
          domainIds.set(value.domain, domainId);
        }
        const domainId = domainIds.get(value.domain);

        if (!categoryIds.has(value.category)) {
          const categoryId = await insertTag(
            client,
            value.category,
            `${value.domain}-${value.category}`,
            'category',
            domainId,
            createdAt,
            questionCounts.category[value.category],
            null,
            'active',
          );
          categoryIds.set(value.category, categoryId);
        }
        const categoryId = categoryIds.get(value.category);

        const topicId = await insertTag(
          client,
          value.topic,
          value.tagSearchIndex,
          'topic',
          categoryId,
          createdAt,
          questionCounts.topic[key],
          null,
          'active',
        );
        
        let currentLessonIndex = 1;
        let currentQuestionIndex = 0;
        const questionCounter = { lesson: {} };

        await Array.from({ length: numLevels }).reduce(
          async (previousLevelPromise, _, levelIndex) => {
            await previousLevelPromise;

            const actualLevelIndex = levelIndex + 1;
            const levelTitle = `Level ${actualLevelIndex}`;
            const levelTagSearchIndex = `${value.tagSearchIndex}-level${actualLevelIndex}`;
            let levelQuestionCount = 0;

            if (currentLessonIndex <= numLessons) {
              const levelId = await insertTag(
                client,
                levelTitle,
                levelTagSearchIndex,
                'level',
                topicId,
                createdAt,
                0,
                null,
                'active',
              );
              
              await Array.from({
                length: Math.min(numLessons - levelIndex * 3, 3),
              }).reduce(async (previousLessonPromise, __, lessonIndex) => {
                await previousLessonPromise;

                const actualLessonIndex = lessonIndex + 1;
                const lessonTitle = `Lesson ${actualLessonIndex}`;
                const lessonTagSearchIndex = `${value.tagSearchIndex}-level${actualLevelIndex}-lesson${actualLessonIndex}`;

                const lessonId = await insertTag(
                  client,
                  lessonTitle,
                  lessonTagSearchIndex,
                  'lesson',
                  levelId,
                  createdAt,
                  0,
                  null,
                  'active',
                  null,
                  'new',
                );
                
                const lessonKey = `${key}-level${actualLevelIndex}-lesson${actualLessonIndex}`;
                if (!questionCounter.lesson[lessonKey]) {
                  questionCounter.lesson[lessonKey] = 0;
                }

                let lessonQuestionCount = 0;
                let lessonXp = 0;
                const questionInsertPromises = [];
                const filteredQuestions = questions.filter((question) => {
                  if (question.topic_ids.length === 0) {
                    return false;
                  }
                  const rawTopicId = question.topic_ids[0];
                  const topicIdForQuestion = rawTopicId;
                  const topicData = topicsData[topicIdForQuestion];
                  return (
                    topicData &&
                    topicData.topic === value.topic &&
                    topicData.id === value.id
                  );
                });

                while (
                  currentQuestionIndex < totalQuestions &&
                  questionCounter.lesson[lessonKey] < 8
                ) {
                  const question = filteredQuestions[currentQuestionIndex];
                  if (question.topic_ids.length === 0) {
                    return false;
                  }
                  const rawTopicId = question.topic_ids[0];
                  const topicIdForQuestion = rawTopicId;

                  const topicData = topicsData[topicIdForQuestion];
                  if (topicData) {
                    const insertPromise = insertTag(
                      client,
                      question.question,
                      `${topicData.tagSearchIndex}-level${actualLevelIndex}-lesson${actualLessonIndex}-${question.question}`,
                      'question',
                      lessonId,
                      createdAt,
                      0,
                      'M.C.Q',
                      'active',
                      'new',
                      null,
                      topicId,
                      question.question_id,
                    );
                    questionInsertPromises.push(insertPromise);
                    questionCounter.lesson[lessonKey] += 1;
                    lessonQuestionCount += 1;
                  }
                  currentQuestionIndex += 1;
                  lessonXp += 20;
                }
                await Promise.all(questionInsertPromises);
                currentLessonIndex += 1;
                await updateTagQuestionCount(
                  client,
                  lessonId,
                  lessonQuestionCount,
                );
                await updateLessonXP(client, lessonId, lessonXp);
                levelQuestionCount += lessonQuestionCount;
                await updateTagQuestionCount(
                  client,
                  levelId,
                  levelQuestionCount,
                );
                return Promise.resolve();
              }, Promise.resolve());
              const { revisedLessonTitle, revisedLessonTagSearchIndex } =
                processRevisedLessonIndex(
                  numLessons,
                  levelIndex,
                  value,
                  actualLevelIndex,
                );
              await insertTag(
                client,
                revisedLessonTitle,
                revisedLessonTagSearchIndex,
                'lesson',
                levelId,
                createdAt,
                0,
                null,
                'active',
                null,
                'revised',
              );
            }
            return Promise.resolve();
          },
          Promise.resolve(),
        );

        return Promise.resolve();
      },
      Promise.resolve(),
    );
  }

  await insertData();
};

module.exports = { seedTag };

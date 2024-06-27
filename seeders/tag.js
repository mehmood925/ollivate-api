const fs = require('fs');
const path = require('path');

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
const insertTag = async (
  client,
  title,
  tagSearchIndex,
  type,
  parentId,
  questionCount = null,
  format = null,
  status = 'active',
) => {
  const res = await client.query(
    `INSERT INTO tag (title, tag_search_index, type, parent_id, total_no_of_questions, format, status) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [title, tagSearchIndex, type, parentId, questionCount, format, status],
  );
  return res.rows[0].id;
};

// calculate number of lessons and levels
const calculateLessonsAndLevels = (totalQuestions) => {
  const numLessons = Math.ceil(totalQuestions / 8);
  const numLevels = Math.ceil(totalQuestions / 3);
  return { numLessons, numLevels };
};

// calculate lesson index
const calculateLessonIndex = (questionIndex) =>
  Math.floor((questionIndex - 1) / 8) + 1;

// calculate level index
const calculateLevelIndex = (lessonIndex) => {
  const levelIndex = Math.floor((lessonIndex - 1) / 3) + 1;
  return levelIndex;
};

// insertion function
const seedTag = async (client) => {
  // Paths to JSON files
  const domainsFilePath = path.join(
    __dirname,
    '../',
    'src/data/text/domain_category_topic.json',
  );
  const questionsFilePath = path.join(
    __dirname,
    '../',
    'src/data/text/local_Anesthetics_slim.json',
  );

  const domains = readJSONFile(domainsFilePath);
  if (!domains)
    throw new Error(`Unable to read domains JSON file at '${domainsFilePath}'`);

  const questions = readJSONFile(questionsFilePath);
  if (!questions)
    throw new Error(
      `Unable to read questions JSON file at '${questionsFilePath}'`,
    );

  // Initialize question counts
  const questionCounts = {
    domain: {},
    category: {},
    topic: {},
    level: {},
    lesson: {},
  };

  // Build topics data and question counts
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

  // Process questions to count them by topic and initialize counts for domain, category, and levels
  questions.forEach((question) => {
    let modifiedTopicId = question.topic_ids[0];
    if (question.topic_ids[0].length > 5) {
      modifiedTopicId = question.topic_ids[0].slice(0, -2);
    }
    const topicData = topicsData[modifiedTopicId];
    if (!topicData) return;

    // Count topics
    if (!questionCounts.topic[modifiedTopicId]) {
      questionCounts.topic[modifiedTopicId] = 0;
    }
    questionCounts.topic[modifiedTopicId] += 1;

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

  // Insert domains and categories
  const domainIds = new Map();
  const categoryIds = new Map();
  const topicIds = new Map();
  const levelIds = new Map();
  const lessonIds = new Map();

  async function insertData() {
    await Object.entries(topicsData).reduce(
      async (previousPromise, [key, value]) => {
        await previousPromise;

        const totalQuestions = questionCounts.topic[key];
        const { numLessons, numLevels } =
          calculateLessonsAndLevels(totalQuestions);

        // Insert domain if not already inserted
        if (!domainIds.has(value.domain)) {
          const domainId = await insertTag(
            client,
            value.domain,
            value.domain,
            'domain',
            null,
            questionCounts.domain[value.domain],
            null,
            'active',
          );
          domainIds.set(value.domain, domainId);
        }
        const domainId = domainIds.get(value.domain);

        // Insert category if not already inserted
        if (!categoryIds.has(value.category)) {
          const categoryId = await insertTag(
            client,
            value.category,
            `${value.domain}-${value.category}`,
            'category',
            domainId,
            questionCounts.category[value.category],
            null,
            'active',
          );
          categoryIds.set(value.category, categoryId);
        }
        const categoryId = categoryIds.get(value.category);

        // Insert topic
        const topicId = await insertTag(
          client,
          value.topic,
          value.tagSearchIndex,
          'topic',
          categoryId,
          questionCounts.topic[key],
          null,
          'active',
        );
        topicIds.set(key, topicId);

        // Insert levels and lessons dynamically
        let currentLessonIndex = 1;

        await Array.from({ length: numLevels }).reduce(
          async (previousLevelPromise, _, levelIndex) => {
            await previousLevelPromise;

            const actualLevelIndex = levelIndex + 1;
            const levelTitle = `Level ${actualLevelIndex}`;
            const levelTagSearchIndex = `${value.tagSearchIndex}-level${actualLevelIndex}`;

            // Insert level if there are lessons for this level
            if (currentLessonIndex <= numLessons) {
              const levelId = await insertTag(
                client,
                levelTitle,
                levelTagSearchIndex,
                'level',
                topicId,
                0,
                null,
                'active',
              );
              levelIds.set(`${key}-level${actualLevelIndex}`, levelId);

              // Insert lessons for the current level
              await Array.from({
                length: Math.min(numLessons - levelIndex * 3, 3),
              }).reduce(async (previousLessonPromise, __, lessonIndex) => {
                await previousLessonPromise;

                const actualLessonIndex = lessonIndex + 1;
                const lessonTitle = `Lesson ${actualLessonIndex}`;
                const lessonTagSearchIndex = `${value.tagSearchIndex}-level${actualLevelIndex}-lesson${actualLessonIndex}`;

                // Insert lesson
                const lessonId = await insertTag(
                  client,
                  lessonTitle,
                  lessonTagSearchIndex,
                  'lesson',
                  levelId,
                  0,
                  null,
                  'active',
                );
                lessonIds.set(
                  `${key}-level${actualLevelIndex}-lesson${actualLessonIndex}`,
                  lessonId,
                );

                currentLessonIndex += 1;

                return Promise.resolve();
              }, Promise.resolve());
            }

            return Promise.resolve();
          },
          Promise.resolve(),
        );

        return Promise.resolve();
      },
      Promise.resolve(),
    );

    const questionInserts = await Promise.all(
      questions.map(async (question, index) => {
        const rawTopicId = question.topic_ids[0];
        let topicId = rawTopicId;
        if (rawTopicId.length > 5) {
          topicId = rawTopicId.slice(0, -2);
        }
        const topicData = topicsData[topicId];
        if (!topicData) return [];

        // Determine the lesson index and level index for the current question
        const lessonIndex = calculateLessonIndex(index + 1);
        const levelIndex = calculateLevelIndex(lessonIndex);

        const lessonKey = `${topicId}-level${levelIndex}-lesson${lessonIndex}`;
        const lessonId = lessonIds.get(lessonKey);

        // Increment question count for the lesson
        questionCounts.lesson[lessonKey] += 1;

        // Insert question
        const questionId = await insertTag(
          client,
          question.question,
          `${topicData.tagSearchIndex}-level${levelIndex}-lesson${lessonIndex}-${question.question}`,
          'question',
          lessonId,
          0, // No initial count for questions
          'M.C.Q',
          'active',
        );

        return questionId;
      }),
    );

    // Await all question inserts to complete
    await Promise.all(questionInserts);
  }

  await insertData();

  // console.log('Data insertion complete');
};

module.exports = { seedTag };

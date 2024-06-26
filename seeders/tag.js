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
  const numLevels = Math.ceil(totalQuestions / (3 * 8)); // Each level can contain 3 lessons
  return { numLevels };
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
    question.topic_ids.forEach((topicId) => {
      let modifiedTopicId = topicId;
      if (topicId.length > 5) {
        modifiedTopicId = topicId.slice(0, -2);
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
  });

  // Insert domains and categories
  const domainIds = new Map();
  const categoryIds = new Map();
  const topicIds = new Map();
  const levelIds = new Map();
  const lessonIds = new Map();

  (async () => {
    await Object.entries(topicsData).reduce(
      async (previousPromise, [key, value]) => {
        await previousPromise;

        const totalQuestions = questionCounts.topic[key];
        const { numLevels } = calculateLessonsAndLevels(totalQuestions);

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

        // Insert levels and lessons
        await Array.from({ length: numLevels }).reduce(
          async (previousLevelPromise, _, levelIndex) => {
            await previousLevelPromise;

            const actualLevelIndex = levelIndex + 1;
            const levelTitle = `Level ${actualLevelIndex} for ${value.topic}`;
            const levelTagSearchIndex = `${value.tagSearchIndex}-level${actualLevelIndex}`;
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

            await Array.from({ length: 3 }).reduce(
              async (previousLessonPromise, __, lessonIndex) => {
                await previousLessonPromise;

                const actualLessonIndex = lessonIndex + 1;
                const lessonTitle = `${value.topic} - Lesson ${actualLessonIndex} for Level ${actualLevelIndex}`;
                const lessonTagSearchIndex = `${value.tagSearchIndex}-level${actualLevelIndex}-lesson${actualLessonIndex}`;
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

                // Initialize lesson count for this lesson
                questionCounts.lesson[
                  `${key}-level${actualLevelIndex}-lesson${actualLessonIndex}`
                ] = 0;

                return Promise.resolve();
              },
              Promise.resolve(),
            );

            return Promise.resolve();
          },
          Promise.resolve(),
        );

        return Promise.resolve();
      },
      Promise.resolve(),
    );
  })().catch();

  const questionInserts = questions.flatMap(async (question, index) => {
    const rawTopicId = question.topic_ids[0];
    let topicId = rawTopicId;
    if (rawTopicId.length > 5) {
      topicId = rawTopicId.slice(0, -2);
    }
    const topicData = topicsData[topicId];
    if (!topicData) return [];

    const totalQuestions = questionCounts.topic[topicId];
    const { numLevels } = calculateLessonsAndLevels(totalQuestions);

    // Determine the lesson index and level index for the current question
    const lessonIndex = calculateLessonIndex(index + 1);
    const levelIndex = calculateLevelIndex(lessonIndex, numLevels);
    const lessonTagSearchIndex = `${topicData.tagSearchIndex}-level${levelIndex}-lesson${lessonIndex}`;
    const lessonId = lessonIds.get(
      `${topicId}-level${levelIndex}-lesson${lessonIndex}`,
    );
    questionCounts.lesson[
      `${topicId}-level${levelIndex}-lesson${lessonIndex}`
    ] += 1;

    return insertTag(
      client,
      question.question,
      `${lessonTagSearchIndex}-${question.question}`,
      'question',
      lessonId,
      0,
      'M.C.Q',
      'active',
    );
  });

  await Promise.all(questionInserts);

  // console.log('Data insertion complete');
};

module.exports = { seedTag };

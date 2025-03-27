require('dotenv').config();
const path = require('path');
const { seedQuestionData } = require('./questionData');
const { TagDal } = require('../src/dal/tag');
const { readJSONFile } = require('../src/utils/common');
const { uploadJpgToS3 } = require('../src/utils/s3BucketConfig');
const fs = require('fs');
const { logger } = require('../src/utils/logger');

const domainsFilePath = path.join(
  __dirname,
  '../',
  'src/data/text/domain_category_topic v4.json',
);

const questionsFilePath = path.join(
  __dirname,
  '../',
  'src/data/text/questions_23_march_V2.json',
);

const calculateLessonsAndLevels = (params) => {
  const { questionCount } = params;
  const lessonCount = Math.ceil(questionCount / 8);
  const levelCount = Math.ceil(lessonCount / 3);
  return { lessonCount, levelCount };
};

const prepareQuestionsFromFiles = async (filePath) => {
  let rawQuestions = readJSONFile(filePath);
  if (!rawQuestions) {
    throw new Error(`Unable to read questions JSON file at '${filePath}'`);
  }
  console.log({ rawQuestions: rawQuestions.length });

  // Flatten and filter MCQ questions
  const flattenedQuestions = rawQuestions.flatMap((item) =>
    item.questions
      .filter((q) => q.type === 'mcq')
      .map((q) => {
        const { questions, ...rest } = item;
        return { ...rest, ...q };
      }),
  );

  console.log(`Total MCQ Questions: ${flattenedQuestions.length}`);

  // Report Data Collection
  const questionIdMap = new Map();
  const questionTitleMap = new Map();
  const duplicateQuestionIds = new Map();
  const repeatedTitles = new Map();

  for (const q of flattenedQuestions) {
    // Track repeated question IDs
    if (questionIdMap.has(q.question_id)) {
      if (!duplicateQuestionIds.has(q.question_id)) {
        // First time encountering duplicate, initialize the array
        duplicateQuestionIds.set(q.question_id, [
          questionIdMap.get(q.question_id),
        ]);
      }
      duplicateQuestionIds.get(q.question_id).push(q.question);
    } else {
      questionIdMap.set(q.question_id, q.question);
    }

    // Track repeated question titles
    if (questionTitleMap.has(q.question)) {
      repeatedTitles.set(q.question, (repeatedTitles.get(q.question) || 1) + 1);
    } else {
      questionTitleMap.set(q.question, 1);
      repeatedTitles.set(q.question, 1); // Initialize count
    }
  }

  // Generate Report
  const report = {
    duplicateQuestionIds: Object.fromEntries(duplicateQuestionIds),
    repeatedTitles: Object.fromEntries(
      [...repeatedTitles.entries()].filter(([_, count]) => count > 1),
    ),
  };

  // Count distinct questions
  const questionMap = new Map();
  flattenedQuestions.forEach((q) => questionMap.set(q.question, q));
  const distinctQuestions = Array.from(questionMap.values());

  // Extract topics and organize questions
  const topics = {};
  for (const q of distinctQuestions) {
    const topic = q.assigned_topics?.[0]; // Normalize topic case
    if (!topic) continue;

    if (!topics[topic]) {
      topics[topic] = { questions: [], totalCount: 0 };
    }
    topics[topic].questions.push(q);
    topics[topic].totalCount++;
  }

  // Add distinct count and append _v3_x to question IDs
  Object.keys(topics).forEach((topic) => {
    const uniqueQuestions = new Map();
    topics[topic].questions.forEach((q, index) => {
      uniqueQuestions.set(q.question, {
        ...q,
        question_id: `${q.question_id}_v3_${index + 1}`,
      });
    });
    topics[topic].questions = Array.from(uniqueQuestions.values());
  });

  // Check existing questions in the database
  for (const topic in topics) {
    topics[topic].existingCount = 0;
    topics[topic].existingTitles = [];
    topics[topic].newQuestions = [];

    for (const question of topics[topic].questions) {
      const exists = await TagDal.getQuestionByTitle(question.question);
      if (exists) {
        topics[topic].existingCount++;
        topics[topic].existingTitles.push(question.question);
      } else {
        topics[topic].newQuestions.push(question);
      }
    }
    topics[topic].newQuestionCount = topics[topic].newQuestions.length;
  }

  return { report, topics };
};

const seedTagv2 = async (params) => {
  try {
    const { client, createdAt } = params;
    const response = await prepareQuestionsFromFiles(questionsFilePath);
    let { topics, report } = response;

    const lookupObject = readJSONFile(domainsFilePath);
    for (const topicKey of Object.keys(topics)) {
      // Extract topic name by removing the first part (e.g., "I.C.22.")
      const topicName = topicKey.split(' ').slice(1).join(' ');

      // Check if the topic exists in the database
      const topicExists = await TagDal.getTopicByTitle(topicName);
      let topicId;
      if (topicExists) {
        topicId = topicExists.id;
        // Fetch last level of the topic
        const lastLevel = await TagDal.getLastLevelByTopicId(topicExists.id);
        topics[topicKey].domain = topicExists.tag_search_index.split('-')[0];
        topics[topicKey].category = topicExists.tag_search_index.split('-')[1];
        topics[topicKey].topic = topicExists.tag_search_index.split('-')[2];
        topics[topicKey].lastLevel = lastLevel
          ? lastLevel.title.split(' ')[1] * 1
          : 0;
      } else {
        // insert topic in database.
        const topicObject = {
          client,
          title: topicName,
          type: 'topic',
          questionCount: 0,
          status: 'active',
          createdAt,
          updatedAt: createdAt,
          linkedXp: 0,
        };
        topicId = await TagDal.insertLevel(topicObject);
        const category = await TagDal.getCategoryByNameTagTagRel(
          lookupObject[topics[topicKey].newQuestions[0].topic_ids[0]].category,
        );
        const tagtagRelTopic = {
          client,
          tagId: topicId,
          parentId: category.id,
          tagSearchIndex: `${category.tag_search_index}-${topicName}`,
          type: 'topic',
        };
        await TagDal.insertTagTagRel(tagtagRelTopic);

        topics[topicKey].domain =
          lookupObject[topics[topicKey].newQuestions[0].topic_ids[0]].domain;
        topics[topicKey].category =
          lookupObject[topics[topicKey].newQuestions[0].topic_ids[0]].category;
        topics[topicKey].topic = topicName;
        topics[topicKey].lastLevel = null;
      }
    }
    for (const topicKey of Object.keys(topics)) {
      let questions = topics[topicKey].newQuestions;
      let questionCount = topics[topicKey].newQuestions.length;
      let domain = topics[topicKey].domain;
      let category = topics[topicKey].category;
      let topic = topics[topicKey].topic;
      let lastLevel = topics[topicKey].lastLevel;
      const topicExists = await TagDal.getTopicByTitle(topic);
      const topicId = topicExists.id;

      const newLevelIndex = lastLevel ? lastLevel + 1 : 1;
      const { lessonCount, levelCount } = calculateLessonsAndLevels({
        questionCount,
      });
      const maxLevelIndex = newLevelIndex + levelCount - 1;
      const totalQuestionCount = questionCount;

      //for (let i = 0; i < questionCount; i++) {
      let remainingQuestionCount = totalQuestionCount;
      for (let i = newLevelIndex; i <= maxLevelIndex; i++) {
        const levelQuestionCount = Math.min(remainingQuestionCount, 24);
        remainingQuestionCount -= levelQuestionCount;

        const levelTitle = `Level ${i}`;

        const levelObject = {
          client,
          title: levelTitle,
          type: 'level',
          questionCount: levelQuestionCount,
          status: 'active',
          createdAt,
          updatedAt: createdAt,
          linkedXp: levelQuestionCount * 20,
        };
        const levelId = await TagDal.insertLevel(levelObject);
        const tagtagRelLevel = {
          client,
          tagId: 1,
          levelId,
          parentId: topicId,
          tagSearchIndex: `${topicExists.tag_search_index}-${levelTitle}`,
          type: 'level',
        };

        await TagDal.insertTagTagRel(tagtagRelLevel);
        const startingLessonindex = 1;
        const maxLessonIndex = Math.ceil(levelQuestionCount / 8);
        let remainingQuestionCountForLesson = levelQuestionCount;
        for (
          let lessonIndex = startingLessonindex;
          lessonIndex <= maxLessonIndex;
          lessonIndex++
        ) {
          const lessonQuestionCount = Math.min(
            remainingQuestionCountForLesson,
            8,
          );
          remainingQuestionCountForLesson -= lessonQuestionCount;
          const lessonTitle = `Lesson ${lessonIndex}`;

          const lessonObject = {
            client,
            title: lessonTitle,
            type: 'lesson',
            questionCount: lessonQuestionCount,
            status: 'active',
            createdAt,
            updatedAt: createdAt,
            version: 'new',
          };
          const lessonId = await TagDal.insertLesson(lessonObject);
          const tagtagRelLesson = {
            client,
            tag_search_index: `${topicExists.tag_search_index}-${levelTitle}-${lessonTitle}`,
            tagId: lessonId,
            parentId: levelId,
            type: 'lesson',
          };

          await TagDal.insertTagTagRel(tagtagRelLesson);
          const questionChunk = questions.splice(0, lessonQuestionCount);
          for (
            let questionIndex = 0;
            questionIndex < questionChunk.length;
            questionIndex++
          ) {
            let question = questionChunk[questionIndex];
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
              images: '',
              rationale: question.correct_answer_explanation,
              hint: question.hints.length > 0 ? question.hints[0] : '',
            });
            const tagtagRelQuestion = {
              client,
              tagId: questionId,
              parentId: lessonId,
              tagSearchIndex: `${topicExists.tag_search_index}-${levelTitle}-${lessonTitle}-${question.question_id}`,
              type: 'question',
            };
            await TagDal.insertTagTagRel(tagtagRelQuestion);
            question.id = questionId;
            question.format = 'M.C.Q';
            await seedQuestionData({
              client,
              createdAt,
              question,
            });
          }
          // topic
          const currentQuestionsTopic = await TagDal.getTopicByIndex(
            'title',
            topicExists.title,
          );
          await TagDal.updateTagQuestionCount({
            client: params.client,
            tagId: currentQuestionsTopic.id,
            questionCount:
              questionChunk.length +
              currentQuestionsTopic.total_no_of_questions,
          });

          // category
          const currentQuestionsCat =
            await TagDal.getCategoryByNameTagTagRel(category);
          await TagDal.updateTagQuestionCount({
            client: params.client,
            tagId: currentQuestionsCat.id,
            questionCount:
              questionChunk.length + currentQuestionsCat.total_no_of_questions,
          });
          // domain
          const currentQuestionsDom =
            await TagDal.getDomainByNameTagTagRel(domain);
          await TagDal.updateTagQuestionCount({
            client: params.client,
            tagId: currentQuestionsDom.id,
            questionCount:
              questionChunk.length + currentQuestionsDom.total_no_of_questions,
          });
        }

        const lessonTitle = `Revised Lesson`;

        const lessonObject = {
          client,
          title: lessonTitle,
          type: 'lesson',
          questionCount: 0,
          status: 'active',
          createdAt,
          updatedAt: createdAt,
          version: 'revised',
        };
        const lessonId = await TagDal.insertLesson(lessonObject);
        const tagtagRelLesson = {
          client,
          tag_search_index: `${topicExists.tag_search_index}-${levelTitle}-${lessonTitle}`,
          tagId: lessonId,
          parentId: levelId,
          type: 'lesson',
        };
        await TagDal.insertTagTagRel(tagtagRelLesson);
      }
    }
  } catch (error) {
    console.log({ error });
  }
};

module.exports = { seedTagv2 };

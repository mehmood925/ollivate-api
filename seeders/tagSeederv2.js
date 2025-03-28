require('dotenv').config();
const path = require('path');
const { seedQuestionData } = require('./questionData');
const { TagDal } = require('../src/dal/tag');
const { readJSONFile } = require('../src/utils/common');
const { uploadJpgToS3 } = require('../src/utils/s3BucketConfig');
const fs = require('fs');
const { logger } = require('../src/utils/logger');

const folderPath = path.join(__dirname, '../src/data/questionSeederIcons');
const fileNames = fs.readdirSync(folderPath); // Read all files in the folder
const jpgFiles = fileNames.filter((file) => path.extname(file) === '.jpg'); // Filter SVG files

const questionsFilePath = path.join(
  __dirname,
  '../',
  'src/data/text/questions_delbert_hint.json',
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
    throw new Error(
      `Unable to read questions JSON file at '${questionsFilePath}'`,
    );
  }
  rawQuestions = rawQuestions.flatMap((item) =>
    item.questions
      .filter((q) => q.type === 'mcq')
      .map((q) => {
        const { questions, ...rest } = item;
        return { ...rest, ...q };
      }),
  );
  rawQuestions = rawQuestions.sort(
    (a, b) => (b.images.length || 0) - (a.images.length || 0),
  );
  const topicNames = [
    'Preoperative assessment and preparation of patient',
    'Cardiovascular DOWNERS',
    'Cardiovascular UPPERS',
  ];
  const groupedByAssignedTopics = {};
  rawQuestions.forEach((item) => {
    item.assigned_topics.forEach((topic) => {
      if (!groupedByAssignedTopics[topic]) {
        groupedByAssignedTopics[topic] = { count: 0, questions: [], images: 0 };
      }
      groupedByAssignedTopics[topic].questions.push(item);
      groupedByAssignedTopics[topic].count += 1;
    });
  });
  Object.keys(groupedByAssignedTopics).forEach((topic) => {
    groupedByAssignedTopics[topic].images = groupedByAssignedTopics[
      topic
    ].questions.filter((item) => item.images && item.images.length > 0).length;
  });
  const updatedObject = Object.keys(groupedByAssignedTopics).reduce(
    (acc, key, index) => {
      if (topicNames[index]) {
        acc[topicNames[index]] = groupedByAssignedTopics[key];
      }
      return acc;
    },
    {},
  );
  const resultArray = Object.entries(updatedObject).map(([key, value]) => ({
    title: key,
    ...value,
  }));
  return resultArray;
};

const seedTagv2 = async (params) => {
  try {
    const { client, createdAt } = params;
    const resultArray = await prepareQuestionsFromFiles(questionsFilePath);
    for (let i = 0; i < resultArray.length; i++) {
      const topic = resultArray[i];
      topic.questions = topic.questions.sort(
        (a, b) => a.question_id - b.question_id,
      );
      const dbTopic = await TagDal.getTopicByIndex('title', topic.title);
      if (!dbTopic) {
        throw new Error(`Unable to read topic from database`);
      }

      const lastLevel = await TagDal.getLastLevelByTopicId(dbTopic.id);
      const newLevelIndex = lastLevel.title.split(' ')[1] * 1 + 1;
      const { levelCount } = calculateLessonsAndLevels({
        questionCount: topic.questions.length,
      });
      const maxLevelIndex = newLevelIndex + levelCount - 1;
      const totalQuestionCount = topic.questions.length;
      let remainingQuestionCount = totalQuestionCount;
      const existingQuestion = await TagDal.getByIndex(
        'code',
        topic.questions[0].question_id,
      );
      if (!existingQuestion) {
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
            tagId: levelId,
            parentId: dbTopic.id,
            tagSearchIndex: `${dbTopic.tag_search_index}-${levelTitle}`,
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
              tag_search_index: `${dbTopic.tag_search_index}-${levelTitle}-${lessonTitle}`,
              tagId: lessonId,
              parentId: levelId,
              type: 'lesson',
            };
            await TagDal.insertTagTagRel(tagtagRelLesson);
            const questionChunk = topic.questions.splice(
              0,
              lessonQuestionCount,
            );
            for (
              let questionIndex = 0;
              questionIndex < questionChunk.length;
              questionIndex++
            ) {
              let question = questionChunk[questionIndex];
              //
              if (jpgFiles.includes(question.question_id + '.jpg')) {
                const index = jpgFiles.indexOf(question.question_id + '.jpg');
                const file = jpgFiles[index];
                const filePath = path.join(folderPath, file);
                const url = await uploadJpgToS3(filePath, file);
                question.icon = url;
              }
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
                images: question.icon ?? '',
                rationale: question.correct_answer_explanation,
                hint: question.hints.length > 0 ? question.hints[0] : '',
              });
              const tagtagRelQuestion = {
                client,
                tagId: questionId,
                parentId: lessonId,
                tagSearchIndex: `${dbTopic.tag_search_index}-${levelTitle}-${lessonTitle}-${question.question_id}`,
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
          }
        }
      }
    }
  } catch (error) {
    console.log({ error });
  }
};

module.exports = { seedTagv2 };

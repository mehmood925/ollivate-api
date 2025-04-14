require('dotenv').config();
const path = require('path');
const fs = require('fs')

const topicsFolderPath = path.join(
  __dirname,
  '../',
  'src/data/crna/topic/jsonv2',
);

const readQuestionsGroupedByTopic = (folderPath) => {
  try {
    const files = fs.readdirSync(folderPath);
    const result = {};

    files.forEach(file => {
      const filePath = path.join(folderPath, file);

      if (fs.statSync(filePath).isFile() && file.endsWith('.json')) {
        const jsonString = fs.readFileSync(filePath, 'utf8');
        try {
          const parsedData = JSON.parse(jsonString);

          if (Array.isArray(parsedData.questions) && parsedData.questions.length > 0) {
            const firstTopic = parsedData.questions[0]?.assigned_topics?.[0];
            if (firstTopic) {
              result[firstTopic] = parsedData.questions;
            }
          }

        } catch (parseErr) {
          console.error(`Error parsing JSON from file ${file}:`, parseErr.message);
        }
      }
    });

    return result;
  } catch (err) {
    console.error(`Error reading folder:`, err.message);
    return {};
  }
};

const insertTag = async ({
  client,
  title,
  type,
  totalQuestions = 0,
  parentId = null,
  linkedXp = 0,
  tagSearchIndex = '',
  version = null,
  format = null,
  code = null,
  reference = null,
  images_url = null,
  rationale = null,
}) => {
  const { rows } = await client.query(
    `INSERT INTO crna_tag (
      title, type, total_no_of_questions, linked_xp, status, version,
      format, code, reference, images_url, rationale
    ) VALUES ($1, $2, $3, $4, 'active', $5, $6, $7, $8, $9, $10)
    RETURNING id`,
    [
      title,
      type,
      totalQuestions,
      linkedXp,
      version,
      format,
      code,
      reference,
      images_url,
      rationale,
    ],
  );

  const tagId = rows[0].id;

  await client.query(
    `INSERT INTO crna_tag_tag_rel (tag_id, parent_id, tag_search_index, type)
     VALUES ($1, $2, $3, $4)`,
    [tagId, parentId, tagSearchIndex, type],
  );

  return tagId;
};

const tagExists = async (client, title, type) => {
  const { rowCount } = await client.query(
    `SELECT id FROM crna_tag WHERE title = $1 AND type = $2`,
    [title, type],
  );
  return rowCount > 0;
};

const seedData = async (groupedQuestions, client) => {
  for (const topic of Object.keys(groupedQuestions)) {
    const questions = groupedQuestions[topic];

    if (await tagExists(client, topic, 'topic')) {
      console.log(`Topic "${topic}" already exists. Skipping...`);
      continue;
    }

    const totalQuestions = questions.length;
    const topicLinkedXp = totalQuestions * 20;

    // Insert topic
    const topicId = await insertTag({
      client,
      title: topic,
      type: 'topic',
      totalQuestions,
      linkedXp: topicLinkedXp,
      tagSearchIndex: topic,
    });
    // console.log(`Inserted topic: ${topic} (ID: ${topicId})`);

    const lessons = [];
    for (let i = 0; i < totalQuestions; i += 5) {
      lessons.push(questions.slice(i, i + 5));
    }

    const levels = [];
    for (let i = 0; i < lessons.length; i += 3) {
      levels.push(lessons.slice(i, i + 3));
    }

    for (let levelIndex = 0; levelIndex < levels.length; levelIndex++) {
      const levelLessons = levels[levelIndex];
      const levelTitle = `Level ${levelIndex + 1}`;
      const levelQuestionsCount = levelLessons.reduce(
        (acc, l) => acc + l.length,
        0,
      );
      const levelXp = levelQuestionsCount * 20;
      const levelSearchIndex = `${topic} - ${levelTitle}`;

      const levelId = await insertTag({
        client,
        title: levelTitle,
        type: 'level',
        totalQuestions: levelQuestionsCount,
        linkedXp: levelXp,
        parentId: topicId,
        tagSearchIndex: levelSearchIndex,
      });
      // console.log(`Inserted level: ${levelTitle} (ID: ${levelId})`);

      for (
        let lessonIndex = 0;
        lessonIndex < levelLessons.length;
        lessonIndex++
      ) {
        const lessonQuestions = levelLessons[lessonIndex];
        const lessonTitle = `Lesson ${lessonIndex + 1}`;
        const lessonXp = lessonQuestions.length * 20;
        const lessonSearchIndex = `${levelSearchIndex} - ${lessonTitle}`;

        const lessonId = await insertTag({
          client,
          title: lessonTitle,
          type: 'lesson',
          totalQuestions: lessonQuestions.length,
          linkedXp: lessonXp,
          parentId: levelId,
          tagSearchIndex: lessonSearchIndex,
          version: 'new',
        });
        // console.log(`  Inserted lesson: ${lessonTitle} (ID: ${lessonId})`);

        for (const question of lessonQuestions) {
          const questionTitle = question.question;
          const questionIdStr = question.question_id;
          const questionSearchIndex = `${lessonSearchIndex} - ${questionIdStr}`;

          const questionTagId = await insertTag({
            client,
            title: questionTitle,
            type: 'question',
            totalQuestions: 0,
            linkedXp: 20,
            parentId: lessonId,
            tagSearchIndex: questionSearchIndex,
            format: 'M.C.Q',
            code: questionIdStr,
            reference: question.reference?.[0] || null,
            images_url: null,
            rationale: question.correct_answer_explanation || null,
          });

          // Insert options
          const allOptions = [
            ...(question.correct_options || []).map((opt) => ({
              text: opt,
              status: 'correct',
            })),
            ...(question.wrong_options || []).map((opt) => ({
              text: opt,
              status: 'incorrect',
            })),
          ];

          for (const opt of allOptions) {
            await client.query(
              `INSERT INTO crna_question_option (
                question_id, question_type, option, option_status
              ) VALUES ($1, 'M.C.Q', $2, $3)`,
              [questionTagId, opt.text, opt.status],
            );
          }

          // console.log(
          //   `    Inserted question: ${questionIdStr} (ID: ${questionTagId})`,
          // );
        }
      }
    }
  }
};

const seedCrnaTags = async (params) => {
  try {
    const { client } = params;
    const groupedQuestions = readQuestionsGroupedByTopic(topicsFolderPath);
    await seedData(groupedQuestions, client);
  } catch (error) {
    console.log({ error });
  }
};

module.exports = { seedCrnaTags };

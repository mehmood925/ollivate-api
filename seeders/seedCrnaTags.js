require('dotenv').config();
const path = require('path');
const fs = require('fs');
const aanaData = require("../src/data/crna/topic/aana_details.json");

const topicsFolderPath = path.join(
  __dirname,
  '../',
  'src/data/crna/topic/jsonv2',
);

const categories = {
  "Cardiovascular and Perioperative Risk": [
    "Aortic Stenosis Anesthesia Management",
    "Heart Failure",
    "Mitral Valve Lesions",
    "Perioperative Management of PMs and ICDs"
  ],
  "Pharmacologic Agents in Anesthesia": [
    "ACE Inhibitors and Angiotensin Receptor Blockers",
    "Dexmedetomidine",
    "Remimazolam",
    "Insulin & Hypoglycemics",
    "PONV and antiemetics"
  ],
  "Enhanced Recovery and Perioperative Optimization": [
    "ERAS Protocols",
    "Obesity Perioperative Management",
    "OSA (Obstructive Sleep Apnea)"
  ],
  "Neurological and Cognitive Considerations": [
    "Myasthenia Gravis",
    "Neuromuscular Disorders",
    "Postoperative Cognitive Decline"
  ],
  "Emerging Trends and Professional Practice in Anesthesia": [
    "Cannabis in the Perioperative Period",
    "NBCRNA MAC Program"
  ]
};

const readQuestionsGroupedByTopic = (folderPath) => {
  try {
    const files = fs.readdirSync(folderPath);
    const result = {};

    files.forEach((file) => {
      const filePath = path.join(folderPath, file);

      if (fs.statSync(filePath).isFile() && file.endsWith('.json')) {
        const jsonString = fs.readFileSync(filePath, 'utf8');
        try {
          const parsedData = JSON.parse(jsonString);

          if (
            Array.isArray(parsedData.questions) &&
            parsedData.questions.length > 0
          ) {
            const firstTopic = parsedData.questions[0]?.assigned_topics?.[0];
            if (firstTopic) {
              result[firstTopic] = parsedData.questions;
            }
          }
        } catch (parseErr) {
          console.error(
            `Error parsing JSON from file ${file}:`,
            parseErr.message,
          );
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
  let existingTag;
    const res = await client.query(
      `SELECT id FROM crna_tag WHERE type = $1 AND title = $2`,
      [type, title]
    );
    existingTag = res.rows[0];


  let tagId;

  
  if (existingTag) {
    console.log('existingTag ', existingTag ,title, type);
    tagId = existingTag.id;

    await client.query(
      `UPDATE crna_tag SET
        title = $1,
        total_no_of_questions = $2,
        linked_xp = $3,
        version = $4,
        format = $5,
        reference = $6,
        rationale = $7,
        images_url = $8
       WHERE id = $9`,
      [
        title,
        totalQuestions,
        linkedXp,
        version,
        format,
        reference,
        rationale,
        images_url,
        tagId
      ]
    );

  } else {
    console.log('inserting new tag', title, type);
    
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
      ]
    );

    tagId = rows[0].id;

    await client.query(
      `INSERT INTO crna_tag_tag_rel (tag_id, parent_id, tag_search_index, type)
       VALUES ($1, $2, $3, $4)`,
      [tagId, parentId, tagSearchIndex, type]
    );
  }

  return tagId;
};

const insertAanaDetails = async (client, aanaDetails, topicId) => {
  const {
    courseId,
    classId,
    maxCeCredits,
    courseStartDate,
    courseEndDate,
    apRecordId
  } = aanaDetails;

  const { rows } = await client.query(
    `INSERT INTO aana_details (
      topic_id, course_id, class_id, course_start_date, course_end_date, max_ce_credits, ap_record_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING id`,
    [
      topicId,
      courseId,
      classId,
      courseStartDate,
      courseEndDate,
      maxCeCredits,
      apRecordId
    ],
  );

  return rows[0].id;
};

const updateAanaDetails = async (client, aanaDetails, aanaDetailsId) => {
  const {
    courseId,
    classId,
    maxCeCredits,
    courseStartDate,
    courseEndDate,
    apRecordId
  } = aanaDetails;

  await client.query(
    `UPDATE aana_details SET
      course_id = $1,
      class_id = $2,
      course_start_date = $3,
      course_end_date = $4,
      max_ce_credits = $5,
      ap_record_id = $6
    WHERE id = $7`,
    [
      courseId,
      classId,
      courseStartDate,
      courseEndDate,
      maxCeCredits,
      apRecordId,
      aanaDetailsId,
    ],
  );
}

const aanaDetailsExists = async (client, topicId, courseId, classId) => {
  const { rows } = await client.query(
    `SELECT id FROM aana_details WHERE topic_id = $1`,
    [topicId],
  );
  return rows.length > 0 ? rows[0] : null;
}


const tagExists = async (client, title, type) => {
  const { rows } = await client.query(
    `SELECT id FROM crna_tag WHERE title = $1 AND type = $2`,
    [title, type],
  );
  return rows.length > 0 ? rows[0] : null;
};

const seedData = async (groupedQuestions, client) => {
  const aanaDetails = aanaData.aanaDetails
  for (const [categoryTitle, topics] of Object.entries(categories)) {
    let categoryTotalQuestions = 0;

    for (const topic of topics) {
      if (groupedQuestions[topic]) {
        categoryTotalQuestions += groupedQuestions[topic].length;
      }
    }

    const categoryLinkedXp = categoryTotalQuestions * 20;

    const categoryId = await insertTag({
      client,
      title: categoryTitle,
      type: 'category',
      tagSearchIndex: categoryTitle,
      totalQuestions: categoryTotalQuestions,
      linkedXp: categoryLinkedXp,
    });

    for (const topic of topics) {
      const questions = groupedQuestions[topic];
      if (!questions) continue;
      const topicExists = await tagExists(client, topic, 'topic');
      const aanaTopicDetails = aanaDetails[topic];
      const { courseId, classId }  = aanaTopicDetails
      if (topicExists) {
        const aanaDetailsAlreadyExists = await aanaDetailsExists(client, topicExists.id, courseId, classId);
        if (!aanaDetailsAlreadyExists) {
          await insertAanaDetails(client, aanaTopicDetails, topicExists.id)
        } else {
          await updateAanaDetails(client, aanaTopicDetails, aanaDetailsAlreadyExists.id)
        }
      }

      const totalQuestions = questions.length;
      const topicLinkedXp = totalQuestions * 20;
      const topicSearchIndex = `${categoryTitle} - ${topic}`;

      const topicId = await insertTag({
        client,
        title: topic,
        type: 'topic',
        totalQuestions,
        linkedXp: topicLinkedXp,
        tagSearchIndex: topicSearchIndex,
        parentId: categoryId,
      });

      const aanaDetailsAlreadyExists = await aanaDetailsExists(client, topicId, courseId, classId);
      if (!aanaDetailsAlreadyExists) {
        await insertAanaDetails(client, aanaTopicDetails, topicId)
      } else {
        await updateAanaDetails(client, aanaTopicDetails, aanaDetailsAlreadyExists.id)

      }

      const lessons = [];
      for (let i = 0; i < totalQuestions; i += 5) {
        lessons.push(questions.slice(i, i + 5));
      }

      for (let i = 0; i < lessons.length; i++) {
        const lessonQuestions = lessons[i];
        const levelTitle = `Level ${i + 1}`;
        const lessonTitle = `Lesson 1`;
        const levelSearchIndex = `${topicSearchIndex} - ${levelTitle}`;
        const lessonSearchIndex = `${levelSearchIndex} - ${lessonTitle}`;

        const levelId = await insertTag({
          client,
          title: levelTitle,
          type: 'level',
          totalQuestions: lessonQuestions.length,
          linkedXp: lessonQuestions.length * 20,
          parentId: topicId,
          tagSearchIndex: levelSearchIndex,
        });

        const lessonId = await insertTag({
          client,
          title: lessonTitle,
          type: 'lesson',
          totalQuestions: lessonQuestions.length,
          linkedXp: lessonQuestions.length * 20,
          parentId: levelId,
          tagSearchIndex: lessonSearchIndex,
          version: 'new',
        });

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
          const existing = await client.query(
            `SELECT * FROM crna_question_option 
            WHERE question_id = $1 AND option = $2`,
            [questionTagId, opt.text]
          );

          if (existing.rows.length > 0) {
            // Update existing option
            await client.query(
              `UPDATE crna_question_option 
              SET option_status = $1 
              WHERE question_id = $2 AND option = $3`,
              [opt.status, questionTagId, opt.text]
            );
          } else {
            // Insert new option
            await client.query(
              `INSERT INTO crna_question_option (
                question_id, question_type, option, option_status
              ) VALUES ($1, 'M.C.Q', $2, $3)`,
              [questionTagId, opt.text, opt.status],
            );
          }
        }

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

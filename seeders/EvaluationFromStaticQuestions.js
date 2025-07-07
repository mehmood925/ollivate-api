require('dotenv').config();
const { logger } = require('../src/utils/logger');
const path = require('path');
const fs = require('fs');

async function insertQuestion(client, params) {
  const keys = Object.keys(params).map((key) => `"${key}"`);
  const values = Object.values(params);
  const placeholders = keys.map((_, index) => `$${index + 1}`);
  const query =
    'INSERT INTO "crna_tag" (' +
    keys.join(', ') +
    ') VALUES (' +
    placeholders.join(', ') +
    ') RETURNING *;';
  const response = await client.query(query, values);
  return response.rows[0];
}
async function insertQuestionTagRel(client, params) {
  const keys = Object.keys(params).map((key) => `"${key}"`);
  const values = Object.values(params);
  const placeholders = keys.map((_, index) => `$${index + 1}`);
  const query =
    'INSERT INTO "crna_tag_tag_rel" (' +
    keys.join(', ') +
    ') VALUES (' +
    placeholders.join(', ') +
    ') RETURNING *;';
  const response = await client.query(query, values);
  return response.rows[0];
}

async function questionExist(client, title) {
  const query = 'SELECT id FROM "crna_tag" WHERE title = $1 AND type = $2';
  const { rows } = await client.query(query, [title, 'question']);
  return rows[0]?.id;
}


async function removeQuestion(client, id) {
  const crnaTagTAGRelQuery = 'DELETE FROM "crna_tag_tag_rel" WHERE tag_id = $1';
  const query = 'DELETE FROM "crna_tag" WHERE id = $1';
  await client.query(crnaTagTAGRelQuery, [id]);
  await client.query(query, [id]);
}


async function checkFeedbackQuestionToRemove(client, titles) {
  const query =
    'SELECT id FROM "crna_tag" WHERE title = ANY($1) AND type = $2';
  const { rows } = await client.query(query, [titles, 'question']);
  return rows.length === 7;
}

const seedEvaluationFormStaticQuestions = async (params) => {
  try {
    const folderPath = path.join(__dirname, '../src/data/crna/Evaluation_form');
    const fileNames = fs.readdirSync(folderPath);

    const jsonFiles = fileNames.filter(
      (file) => path.extname(file) === '.json',
    );

    for (let file of jsonFiles) {
      const filePath = path.join(folderPath, file);
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      const jsonData = JSON.parse(fileContent);
      const { questions } = jsonData;
      const shouldRemoveFeedbackQuestions = await checkFeedbackQuestionToRemove(params.client, questions.map((q) => q.title));
      if(shouldRemoveFeedbackQuestions) {
        console.log('====> Static Questions :: Removing feedback questions to maintain order...');
        const feedbackQuestionTitles = questions.map((q) => q.title);
        const feedbackQuestionIds = await Promise.all(
          feedbackQuestionTitles.map((title) =>
            questionExist(params.client, title),
          ),
        );
        await Promise.all(
          feedbackQuestionIds.map((id) => removeQuestion(params.client, id)),
        );
      }
      for (const question of questions) {
        const { title, format } = question;
        const alreadyExists = await questionExist(params.client, title);

        if (alreadyExists) {
          continue;
        }

        const result = await insertQuestion(params.client, {
          title,
          format,
          type: 'question',
          total_no_of_questions: 0,
          status: 'active',
          parent_type: 'evaluation-form',
        });

        const tagId = result.id;
        const parantId = null;
        await insertQuestionTagRel(params.client, {
          tag_id: tagId,
          parent_id: parantId,
          type: 'question',

        });
      }
    }
    logger.info('====> Static Questions seeding completed.');
  } catch (error) {
    logger.info('====> ERROR STATIC QUESTIONS SEEDER');
    logger.error(error.message);
  }
};

module.exports = { seedEvaluationFormStaticQuestions };

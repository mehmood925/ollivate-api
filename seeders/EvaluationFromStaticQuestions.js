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

async function updateTag(client, params) {
  const keys = Object.keys(params).map((key) => `"${key}"`);
  const values = Object.values(params);
  const placeholders = keys.map((_, index) => `$${index + 1}`);
  const query =
    'UPDATE "crna_tag" SET ' +
    keys.map((key, index) => `${key} = $${index + 1}`).join(', ') +
    ' WHERE id = $' +
    (keys.length + 1) +
    ' RETURNING *;';
  const response = await client.query(query, [...values, params.id]);
  return response.rows[0];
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

      for (const question of questions) {
        const { title, format } = question;
        const alreadyExists = await questionExist(params.client, title);

        if (alreadyExists) {
          await updateTag(params.client, {
            id: alreadyExists,
            format,
            creation_context: 'evaluation-form'
          });
          continue;
        }

        const result = await insertQuestion(params.client, {
          title,
          format,
          type: 'question',
          total_no_of_questions: 0,
          status: 'active',
          creation_context: 'evaluation-form',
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

require('dotenv').config();
const { logger } = require('../src/utils/logger');
const path = require('path');
const fs = require('fs');

async function insertExam(client, params) {
  const keys = Object.keys(params).map((key) => `"${key}"`);
  const values = Object.values(params);
  const placeholders = keys.map((_, index) => `$${index + 1}`);
  const query =
    'INSERT INTO "pre_exam" (' +
    keys.join(', ') +
    ') VALUES (' +
    placeholders.join(', ') +
    ') RETURNING *;';
  const response = await client.query(query, values);
  return response.rows[0];
}

async function examExists(client, title) {
  const query = 'SELECT id FROM "pre_exam" WHERE title = $1';
  const { rows } = await client.query(query, [title]);
  return rows.length > 0;
}

const seedPreExams = async (params) => {
  try {
    const folderPath = path.join(__dirname, '../src/data/srna/json/preExam');
    const fileNames = fs.readdirSync(folderPath);

    const jsonFiles = fileNames.filter(
      (file) => path.extname(file) === '.json',
    );

    for (let file of jsonFiles) {
      const filePath = path.join(folderPath, file);
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      const jsonData = JSON.parse(fileContent);
      const { questions } = jsonData;
      const title = file.split('.')[0];
      const alreadyExists = await examExists(params.client, title);

      if (alreadyExists) {
        continue;
      }

      const exam = {
        title,
        questions: JSON.stringify(questions.map((q) => ({...q, question_id: parseInt(q.question_id)}))),
        question_count: questions.length,
        is_deleted: false,
        created_at: new Date(),
        updated_at: new Date(),
      };

      await insertExam(params.client, exam);
    }
    logger.info('====> Pre-exam seeding completed.');
  } catch (error) {
    logger.info('====> ERROR PRE EXAM SEEDER');
    logger.error(error.message);
  }
};

module.exports = { seedPreExams };

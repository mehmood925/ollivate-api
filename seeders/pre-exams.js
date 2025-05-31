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

async function updateExam(client, { examId, questions, count ,examType}) {
  const query = `
  UPDATE pre_exam
  SET 
    questions = $1,
    question_count = $2,
    type = $4,
    updated_at = NOW()
  WHERE id = $3
  RETURNING *;
`;
  const values = [questions, count, examId, examType];
  const result = await client.query(query, values);
  return result.rows[0] || null;
}

async function examExists(client, title) {
  const query = 'SELECT id FROM "pre_exam" WHERE title = $1';
  const { rows } = await client.query(query, [title]);
  return rows?.[0]
}
async function getByIndexes(client, index, values) {
  const query = `SELECT t.*, ttr.tag_search_index FROM tag t inner join tag_tag_rel ttr on t.id = ttr.tag_id  WHERE t.${index} = ANY($1) `;
  const result = await client.query(query, [values]);
  if (result.rows.length === 0) return null;
  return result.rows;
}


async function getQuestionsDomain(client, params) {
  const { questions } = params;
  const questionIds = questions.map((q) => q.question_id);
  const query = `WITH RECURSIVE tag_hierarchy AS (
      SELECT 
        t.id,
        t.title,
        t.type,
        ttr.parent_id,
        t.id AS question_tag_id
      FROM tag t
      LEFT JOIN tag_tag_rel ttr ON t.id = ttr.tag_id
      WHERE t.id = ANY($1)

      UNION ALL
      SELECT 
        t.id,
        t.title,
        t.type,
        ttr.parent_id,
        th.question_tag_id
      FROM tag t
      INNER JOIN tag_tag_rel ttr ON t.id = ttr.parent_id
      INNER JOIN tag_hierarchy th ON ttr.tag_id = th.id
    )
    SELECT DISTINCT
      th.question_tag_id,
      th.title AS domain_name
    FROM tag_hierarchy th
    LEFT JOIN tag_tag_rel ttr ON th.id = ttr.tag_id
    WHERE ttr.parent_id IS NULL;
`
  const { rows } = await client.query(query, [questionIds]);
  const dbQuestions = await getByIndexes(client, 'id', questionIds);

  const dbQuestionIds = new Set(dbQuestions.map((q) => q.id));

  // Filter only those questions whose `question_id` exists in `dbQuestions`
  const filterQue = questions.filter((que) => dbQuestionIds.has(parseInt(que.question_id)));
  return {
    questions: JSON.stringify(filterQue.map((q) => {
      const domain = rows.find((r) => r.question_tag_id === q.question_id);
      return {
        ...q,
        question_id: parseInt(q.question_id),
        domain: domain ? domain.domain_name : 'Basic Sciences',
      };
    })),
    count: filterQue.length,
  };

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
      const examType = title.split('_')[0]
      const { questions: questionsWithDomain, count } = await getQuestionsDomain(params.client, { questions });
      if (alreadyExists) {
        await updateExam(params.client, { examId: alreadyExists.id, questions: questionsWithDomain, count, examType });
        continue;
      }
      const exam = {
        title,
        questions: questionsWithDomain,
        question_count: questions.length,
        is_deleted: false,
        type: examType,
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

const { logger } = require('../src/utils/logger');
const path = require('path');
const fs = require('fs');

const updateEvaluationFormQuestions = async ({ client }) => {
  try {
    const folderPath = path.resolve(__dirname, '../src/data/crna/Evaluation_form');

    if (!fs.existsSync(folderPath)) {
      throw new Error(`Folder not found: ${folderPath}`);
    }

    const jsonFiles = fs.readdirSync(folderPath).filter(file => path.extname(file) === '.json');

    for (const file of jsonFiles) {
      const filePath = path.join(folderPath, file);
      const fileContent = fs.readFileSync(filePath, 'utf-8');

      let questions;
      try {
        const parsed = JSON.parse(fileContent);
        questions = parsed.questions || [];
      } catch (parseErr) {
        logger.error(`Failed to parse JSON in file ${file}:`, parseErr);
        continue;
      }

      if (!questions.length) continue;

      const titles = questions.map(q => q.title);

      const selectQuery = `
        SELECT id 
        FROM crna_tag
        WHERE title = ANY($1) AND type = 'question' AND parent_type IS NULL
      `;

      const { rows: existingRows } = await client.query(selectQuery, [titles]);
      if (!existingRows.length) {
        logger.info(`No matching questions found in DB for file: ${file}`);
        continue;
      }

      const idsToUpdate = existingRows.map(row => row.id);

      const updateQuery = `
        UPDATE crna_tag
        SET parent_type = 'evaluation-form'
        WHERE id = ANY($1)
      `;

      await client.query(updateQuery, [idsToUpdate]);
      logger.info(`Updated ${idsToUpdate.length} questions from file "${file}".`);
    }
  } catch (err) {
    logger.error('Error while updating Evaluation-form questions:', err);
  }
};

module.exports = { updateEvaluationFormQuestions };

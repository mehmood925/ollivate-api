require('dotenv').config();
const fs = require('fs');
const pool = require('../utils/database');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { seedTag } = require('./tag');
const {
  seedQuestionsMetaDataAndAnswerAndOption,
} = require('./questionMetadataAndOptionAndAnswer');
const {
  seedOptionAndQuestionResponseSummary,
} = require('./optionAndQuestionResponseSummary');

async function uploadData(lookupFilePath, questionsFilePath, createdAt) {
  try {
    await seedTag(pool, lookupFilePath, questionsFilePath, createdAt);
    await seedQuestionsMetaDataAndAnswerAndOption(
      pool,
      questionsFilePath,
      createdAt,
    );
    await seedOptionAndQuestionResponseSummary(pool, createdAt);
    fs.unlinkSync(lookupFilePath);
    fs.unlinkSync(questionsFilePath);
  } catch (error) {
    throw new CustomError(ERROR_CODES.ERROR_IN_UPLOADING_DATA);
  }
}

module.exports = { uploadData };

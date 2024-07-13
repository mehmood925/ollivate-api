require('dotenv').config();
const { Pool } = require('pg');
const ERROR_CODES = require('../src/constant/error-messages');
const CustomError = require('../src/utils/error');
const { seedAdmin } = require('./admin');
const { seedTag } = require('./tag');
const {
  seedQuestionsMetaDataAndAnswerAndOption,
} = require('./questionMetadataAndOptionAndAnswer');
const {
  seedOptionAndQuestionResponseSummary,
} = require('./optionAndQuestionResponseSummary');

try {
  (async () => {
    const client = new Pool({
      dialect: 'postgres',
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      port: 5432,
    });
    const createdAt = new Date();
   // await seedAdmin(client);
    await seedTag(client, createdAt);
    await seedQuestionsMetaDataAndAnswerAndOption(client, createdAt);
    await seedOptionAndQuestionResponseSummary(client, createdAt);
  })();
} catch (e) {
  console.log("error: ",e);
  throw new CustomError(ERROR_CODES.ERROR_SEEDING_DATA);
}

require('dotenv').config();
const { Pool } = require('pg');
const ERROR_CODES = require('../src/constant/error-messages');
const CustomError = require('../src/utils/error');
const { seedTag } = require('./tag');
const {
  seedQuestionsMetaDataAndAnswerAndOption,
} = require('./question_metadata_and_option_and_answer');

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
    await seedTag(client);
    await seedQuestionsMetaDataAndAnswerAndOption(client);
  })();
} catch (e) {
  throw new CustomError(ERROR_CODES.ERROR_SEEDING_DATA);
}

require('dotenv').config();
const { Pool } = require('pg');
const ERROR_CODES = require('../src/constant/error-messages');
const CustomError = require('../src/utils/error');
const { seedAdmin } = require('./admin');
const { seedTag } = require('./updatedTagSeeder');
const { seedIcons } = require('./seedIcons');
const { seedAbbreviations } = require('./tagAbbreviation');

const seedQuestions = async () => {
  try {
    const client = new Pool({
      dialect: 'postgres',
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      port: 5432,
    });
    const createdAt = new Date();
    await seedAdmin({ client });
    await seedIcons({ client, createdAt });
    await seedTag({ client, createdAt });
    await seedAbbreviations({client, createdAt})
  } catch (e) {
    console.log(e)
    throw new CustomError(ERROR_CODES.ERROR_SEEDING_DATA);
  }
};

seedQuestions();

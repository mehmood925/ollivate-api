require('dotenv').config();
const { Pool } = require('pg');
const ERROR_CODES = require('../src/constant/error-messages');
const CustomError = require('../src/utils/error');
// const { syncDatabase } = require('./syncDatabase');
// const { syncRationaleImages } = require('./syncRationaleImages');
const { syncTagSearchIndexes } = require('./syncTagSearchIndexes');

const { logger } = require('../src/utils/logger');

const syncDB = async () => {
  try {
    const client = new Pool({
      dialect: 'postgres',
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      port: 5432,
    });
   // await syncDatabase({ client });
   // await syncRationaleImages({ client });
   await syncTagSearchIndexes({ client });
    client.end();
  } catch (e) {
    logger.error(e);
    logger.error(e.message);
    throw new CustomError(ERROR_CODES.ERROR_SYNC);
  }
};

syncDB();

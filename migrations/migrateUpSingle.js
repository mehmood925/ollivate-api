require('dotenv').config();
const { Client } = require('pg');
const path = require('path');
const { logger } = require('../src/utils/logger');

const args = process.argv.slice(2);
const migrationFile = args[0];

if (!migrationFile) {
  logger.error('Please provide a migration file name.');
  process.exit(1);
}

const client = new Client({
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  port: 5432,
  ssl: {
    rejectUnauthorized: false, // for self-signed certs; be careful in production
  },
});

const runMigration = async () => {
  await client.connect();

  try {
    await client.query('BEGIN');
    const migration = require(
      path.join(__dirname, 'migrationFiles', migrationFile),
    );
    await client.query(migration.up);
    await client.query('COMMIT');
    logger.info(`Migrations ran successfully.`);
  } catch (err) {
    logger.error(err.message);
    await client.query('ROLLBACK');
  } finally {
    await client.end();
  }
};

runMigration();

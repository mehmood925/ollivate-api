require('dotenv').config();
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
const { logger } = require('../src/utils/logger');

const client = new Client({
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  port: 5432,
});

const runMigrations = async () => {
  await client.connect();

  try {
    await client.query('BEGIN');
    const migrationDir = path.join(__dirname, 'migrationFiles');
    console.log(migrationDir)
    let migrationFiles = fs
      .readdirSync(migrationDir)
      .filter((file) => file.endsWith('.js'));
    migrationFiles = migrationFiles.reverse();
    for (let file of migrationFiles) {
     
      const migration = require(path.join(migrationDir, file));
      await client.query(migration.down);
    }
    logger.info(`Migrations reverted successfully.`);
    await client.query('COMMIT');
  } catch (err) {
    console.log(err.message);
    logger.error(err.message);
    await client.query('ROLLBACK');
  } finally {
    await client.end();
  }
};

runMigrations();

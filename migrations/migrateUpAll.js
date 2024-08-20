require('dotenv').config();
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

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
    const migrationFiles = fs
      .readdirSync(migrationDir)
      .filter((file) => file.endsWith('.js'));
      const promises = migrationFiles.map(async (file) => {
      // eslint-disable-next-line import/no-dynamic-require
        const migration = require(path.join(migrationDir, file));
        await client.query(migration.up);
      });      
      await Promise.all(promises);
      

    await client.query('COMMIT');
     // console.log('Migrations ran successfully');
  } catch (err) {
    await client.query('ROLLBACK');
     // console.error('Migration failed:', err);
  } finally {
    await client.end();
  }
};

runMigrations();

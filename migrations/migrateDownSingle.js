require('dotenv').config();
const { Client } = require('pg');
const path = require('path');

const args = process.argv.slice(2);
const migrationFile = args[0];

if (!migrationFile) {
  // console.error('Please provide a migration file name.');
  process.exit(1);
}

const client = new Client({
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  port: 5432,
  ssl:false
});

const runMigration = async () => {
  await client.connect();

  try {
    await client.query('BEGIN');
     // eslint-disable-next-line import/no-dynamic-require
    const migration = require(
      path.join(__dirname, 'migrationFiles', migrationFile),
    );
    await client.query(migration.down);
    await client.query('COMMIT');
    // console.log('Migration reversed successfully on file ', migrationFile);
  } catch (err) {
    await client.query('ROLLBACK');
    // console.error('Migration failed:', err);
  } finally {
    await client.end();
  }
};

runMigration();

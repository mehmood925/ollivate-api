require('dotenv').config();
const bcrypt = require('bcrypt');
const { getAdminUsers } = require('../src/data/text/adminUser');
const { logger } = require('../src/utils/logger');

async function fetchUser(client, params) {
  const query = `SELECT id, email FROM "user" WHERE email = '${params.email}'`;
  const response = await client.query(query);
  return response.rows[0];
}

async function createUser(client, params) {
  const keys = Object.keys(params).map((key) => `"${key}"`);
  const values = Object.values(params);
  const placeholders = keys.map((_, index) => `$${index + 1}`);
  const query =
    'INSERT INTO "user" (' +
    keys.join(', ') +
    ') VALUES (' +
    placeholders.join(', ') +
    ') RETURNING *;';
  const response = await client.query(query, values);
  return response.rows[0];
}

const seedAdmin = async (params) => {
  try {
    const { client } = params;
    const records = getAdminUsers();
    for (let record of records) {
      record.password = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
      const exists = await fetchUser(client, record);
      if (!exists) {
        await createUser(client, record);
      }
    }
  } catch (error) {
    logger.info('====> ERROR ADMIN SEEDER');
    logger.error(error.message);
  }
};

module.exports = { seedAdmin };

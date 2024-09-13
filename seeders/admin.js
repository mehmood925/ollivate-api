const bcrypt = require('bcrypt');
const { getAdminUsers } = require('../src/data/text/adminUser');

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
    const adminUsers = getAdminUsers();
    await Promise.all(
      adminUsers.map(async (adminUser) => {
        adminUser.password = await bcrypt.hash(adminUser.password, 10);
        try {
          const exists = await fetchUser(client, adminUser);
          if (!exists) {
            await createUser(client, adminUser);
          }
        } catch (error) {
          console.error(error);
        }
      }),
    );
  } catch (error) {
    console.error(error);
  }
};

module.exports = { seedAdmin };

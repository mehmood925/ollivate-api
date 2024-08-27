const bcrypt = require('bcrypt');
const { getAdminUsers } = require('../src/data/text/adminUser');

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
    const adminUserPromises = adminUsers.map(async (adminUser) => {
      adminUser.password = await bcrypt.hash(adminUser.password, 10);
      try {
        await createUser(client, adminUser);
      } catch (error) {
        console.error(error);
      }
    });
    await Promise.all(adminUserPromises);
  } catch (error) {
    console.error(error);
  }
};

module.exports = { seedAdmin };

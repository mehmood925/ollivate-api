const bcrypt = require('bcrypt');
const { getAdminUsers } = require('../src/data/text/adminUser');

async function createUser(client, params) {
  let keys = Object.keys(params);
  keys = keys.map((key) => `"${key}"`);
  const values = Object.values(params);
  const query = `INSERT INTO "user" (${keys.join(', ')})
      VALUES (${keys.map((_, index) => `$${index + 1}`).join(', ')})
      RETURNING *;
    `;
  const response = await client.query(query, values);
  return response.rows[0];
}

const seedAdmin = async (client) => {
  try {
    const adminUsers = getAdminUsers();
    const adminUserPromises = adminUsers.map(async (adminUser) => {
      adminUser.password = await bcrypt.hash(adminUser.password, 10);
      try {
        await createUser(client, adminUser);
      } catch (error) {
        // console.log(error);
      }
    });
    await Promise.all(adminUserPromises);
    // console.log('Admin Users Seeded');
  } catch (error) {
    // console.log(error);
  }
};

module.exports = { seedAdmin };

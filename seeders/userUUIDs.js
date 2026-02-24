const { v4: uuidv4 } = require('uuid');
const userUUIDs = async (params) => {
  try {
    const { client } = params;
    const query = `SELECT id FROM "user" where uuid IS NULL`;
    const users = await client.query(query);

    for (const user of users.rows) {
      try {
        const query = `UPDATE "user" SET uuid = $1 WHERE id=$2`;
        await client.query(query, [uuidv4(), user.id]);
      } catch (error) {
        console.error(`Error Seeding uuid in users table for user ${user.id}:`, error);
      }
      
    }
  } catch (error) {
    console.error(error);
  }
};

module.exports = { userUUIDs };

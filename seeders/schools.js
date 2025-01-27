const path = require('path');
const schools = require('../src/data/text/schools');

const seedSchools = async (params) => {
  try {
    const { client } = params;

    for (const school of schools) {
      const query = `SELECT * FROM "school" WHERE "name" = $1`;
      const response = await client.query(query, [school]);
      if (!response.rows[0]) {
        try {
          const query = `INSERT INTO "school" ("name") VALUES ($1) RETURNING *;`;
          await client.query(query, [school]);
        } catch (error) {
          console.error(`Error Seeding school ${school}:`, error);
        }
      }
    }
  } catch (error) {
    console.error(error);
  }
};

module.exports = { seedSchools };

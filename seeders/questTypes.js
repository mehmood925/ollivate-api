const { questTypes } = require('../src/data/text/questTypes');
const { logger } = require('../src/utils/logger');

async function fetchRecord(client, params) {
  const { table, column, value } = params;
  const query = `SELECT id FROM ${table} WHERE ${column} = '${value}'`;
  const response = await client.query(query);
  return response.rows[0];
}

async function createRecord(client, params) {
  const { record, table } = params;
  const keys = Object.keys(record).map((key) => `"${key}"`);
  const values = Object.values(record);
  const placeholders = keys.map((_, index) => `$${index + 1}`);
  const query =
    `INSERT INTO ${table} (` +
    keys.join(', ') +
    ') VALUES (' +
    placeholders.join(', ') +
    ') RETURNING *;';
  const response = await client.query(query, values);
  return response.rows[0];
}

const seedQuestTypes = async (params) => {
  try {
    const { client } = params;
    for (let record of questTypes) {
      try {
        const questTypeExists = await fetchRecord(client, {
          table: 'quest_type',
          column: 'title',
          value: record.title,
        });
        if (!questTypeExists) {
          await createRecord(client, { table: 'quest_type', record });
        }
      } catch (error) {
        logger.error(error);
      }
    }
  } catch (error) {
    logger.error(error);
  }
};

module.exports = { seedQuestTypes };

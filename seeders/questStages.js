const { questStages } = require('../src/data/text/quests');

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

const seedQuestStages = async (params) => {
  const { client } = params;
  for (let record of questStages) {
    const questStageExists = await fetchRecord(client, {
      table: 'quest_stage',
      column: 'criteria',
      value: record.criteria,
    });
    if (!questStageExists) {
      const quest_id = await fetchRecord(client, {
        table: 'quest',
        column: 'title',
        value: record.quest_id,
      });
      record.quest_id = quest_id.id;
      await createRecord(client, { table: 'quest_stage', record });
    }
  }
};

module.exports = { seedQuestStages };

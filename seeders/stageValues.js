const { stageValues } = require('../src/data/text/quests');

async function fetchRecord(client, params) {
  const { table, column, value } = params;
  const query = `SELECT id FROM ${table} WHERE ${column} = '${value}'`;
  const response = await client.query(query);
  return response.rows[0];
}

async function fetchExistingValue(client, params) {
  const { table, column1, column2, value1, value2 } = params;
  const query = `SELECT id FROM ${table} WHERE ${column1} = '${value1}' AND ${column2} = '${value2}'`;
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

const seedStageValues = async (params) => {
  const { client } = params;
  for (let record of stageValues) {
    /*
    {
      quest_id: 'Master of Diversity',
      title: 'Dual Topic Rocket',
      criteria: 'Complete 5 lesson from 2 topics',
      reward_value: 2000,
    },
    */
    const stage_id = await fetchRecord(client, {
      table: 'quest_stage',
      column: 'criteria',
      value: record.stage_id,
    });
    const stageValueExists = await fetchExistingValue(client, {
      table: 'stage_value',
      column1: 'stage_id',
      column2: 'action_item',
      value1: stage_id.id,
      value2: record.action_item,
    });
    if (!stageValueExists) {
      record.stage_id = stage_id.id;
      await createRecord(client, { table: 'stage_value', record });
    }
  }
};

module.exports = { seedStageValues };

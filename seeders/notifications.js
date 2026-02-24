const { notifications } = require('../src/data/text/notifications');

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

const seedNotifications = async (params) => {
  const { client } = params;
  for (let record of notifications) {
    const recordExists = await fetchRecord(client, {
      table: 'notifications',
      column: 'title',
      value: record.title,
    });
    if (!recordExists) {
      record.is_active = true;
      await createRecord(client, { table: 'notifications', record });
    }
  }
};

module.exports = { seedNotifications };

const { notifications_data } = require('../src/data/text/notifications');

async function fetchExistingValue(client, params) {
  const { table, column1, column2, value1, value2 } = params;
  const query = `SELECT id FROM ${table} WHERE ${column1} = '${value1}' AND ${column2} = '${value2}'`;
  const response = await client.query(query);
  return response.rows[0];
}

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

const seedNotificationsData = async (params) => {
  const { client } = params;
  for (let record of notifications_data) {
    const notification = await fetchRecord(client, {
      table: 'notifications',
      column: 'title',
      value: record.notification_id,
    });
    const stageValueExists = await fetchExistingValue(client, {
      table: 'notifications_data',
      column1: 'notification_type',
      column2: 'title',
      value1: record.notification_type,
      value2: record.title,
    });
    if (!stageValueExists) {
      record.notification_id = notification.id;
      record.url = null;
      record.is_active = true;
      await createRecord(client, { table: 'notifications_data', record });
    }
  }
};

module.exports = { seedNotificationsData };

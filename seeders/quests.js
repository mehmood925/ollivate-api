const path = require('path');
const { uploadToS3 } = require('../src/utils/s3BucketConfig');
const fs = require('fs');

const { quests } = require('../src/data/text/quests');

async function fetchRecord(client, params) {
  const { table, column, value } = params;
  const query = `SELECT id FROM ${table} WHERE ${column} = '${value}'`;
  const response = await client.query(query);
  return response.rows[0];
}

async function fetchRoles(client) {
  const query = `SELECT id, title FROM "role"`;
  const response = await client.query(query);
  const roleMap = response.rows.reduce((acc, role) => {
    acc[role.title] = role.id;
    return acc;
  }, {});
  return roleMap;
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

const seedQuests = async (params) => {
  const { client } = params;
  const folderPath = path.join(__dirname, '../src/data/questIcons');
  const fileNames = fs.readdirSync(folderPath); // Read all files in the folder
  const svgFiles = fileNames.filter((file) => path.extname(file) === '.svg'); // Filter SVG files
  const roles = await fetchRoles(client);

  for (let record of quests) {
    const questExists = await fetchRecord(client, {
      table: 'quest',
      column: 'title',
      value: record.title,
    });
    if (!questExists) {
      const reward_id = await fetchRecord(client, {
        table: 'reward',
        column: 'title',
        value: record.reward_id,
      });
      const type_id = await fetchRecord(client, {
        table: 'quest_type',
        column: 'title',
        value: record.type_id,
      });
      record.reward_id = reward_id.id;
      record.type_id = type_id.id;
      record.is_active = true;
      record.role_id = roles[record.role];

      /** Deleting role as we got role_id from this and if I don't remove it'll be consider as column of quest table which isn't */
      delete record.role;

      const file = svgFiles.find((icon) => icon === `${record.title}.svg`);
      const filePath = path.join(folderPath, file);
      const url = await uploadToS3(filePath, file);
      record.icon = url;
      await createRecord(client, { table: 'quest', record });
    }
  }
};

module.exports = { seedQuests };

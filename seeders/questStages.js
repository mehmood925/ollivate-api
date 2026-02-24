const { questStages } = require('../src/data/text/quests');
const { fetchRecord, fetchRoles } = require('../src/utils/authorization');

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
  const roles = await fetchRoles(client);
  for (let record of questStages) {
    const questStageExists = await fetchRecord({
      client,
      table: 'quest_stage',
      filter: { criteria:  record.criteria, title: record.title }
    });
    if (!questStageExists) {
      const quest_id = await fetchRecord({
        client,
        table: 'quest',
        filter: { title: record.quest_id, role_id: roles[record.role] }
      });

       /** Deleting role as we got role_id from this and if I don't remove it'll be consider as column of quest_stage table which isn't, also reason I used role in stage seeding data is to make it more dynamic, otherwise I won't be able to check if current stage belongs to which role(in case of same quest title) */
      delete record.role;
      record.quest_id = quest_id.id;
      await createRecord(client, { table: 'quest_stage', record });
    }
  }
};

module.exports = { seedQuestStages };

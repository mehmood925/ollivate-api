require('dotenv').config();
const { subscriptions } = require('../src/data/text/subscriptions'); 
const { plans } = require('../src/data/text/plans');

// Fetch a record by table, column, and value
async function fetchRecord(client, params) {
  const { table, column, value } = params;
  const query = `SELECT id FROM ${table} WHERE ${column} = '${value}'`;
  const response = await client.query(query);
  return response.rows[0];
}

// Create a record in a given table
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

// Insert subscription records if they don't exist
async function seedSubscriptions(params) {
  const { client } = params;
  for (const subscription of subscriptions) {
    const subscriptionExists = await fetchRecord(client, {
      table: 'subscriptions',
      column: 'name',
      value: subscription.name,
    });

    if (!subscriptionExists) {
      await createRecord(client, { table: 'subscriptions', record: subscription });
    } else {
      console.log(`Subscription already exists: ${subscription.name}`);
    }
  }
}

// Seed plan records, ensuring subscription exists
const seedPlans = async (params) => {
  const { client } = params;
  for (const plan of plans) {
    const subscription = await fetchRecord(client, {
      table: 'subscriptions',
      column: 'id',
      value: plan.subscription_id,
    });

    if (!subscription) {
      console.error(`Subscription not found: ${plan.subscriptionName}`);
      continue;
    }

    const planExists = await fetchRecord(client, {
      table: 'plans',
      column: 'name',
      value: plan.name,
    });

    if (!planExists) {
      const record = { ...plan, subscription_id: subscription.id };
      delete record.subscriptionName; 
      await createRecord(client, { table: 'plans', record });
    }
  }
};

module.exports = { seedSubscriptions, seedPlans };

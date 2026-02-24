const { logger } = require("../src/utils/logger");

require("dotenv").config();
const stripe = require('stripe')(process.env.STRIPE_TEST_KEY);

// Fetch a record by table, column, and value
async function fetchRecord(client, params) {
  const { table, column, value } = params;
  const query = `SELECT id FROM ${table} WHERE ${column} = $1`;
  const response = await client.query(query, [value]);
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
    keys.join(", ") +
    ") VALUES (" +
    placeholders.join(", ") +
    ") RETURNING *;";

  const response = await client.query(query, values);
  return response.rows[0];
}

// Insert gateway records if they don't exist
async function seedGateways({ client }) {
  try {
    logger.info('***** Stripe Environment Variable Starts here *****');
    logger.info(typeof process.env.STRIPE_TEST_KEY);
    logger.info(process.env.STRIPE_TEST_KEY);
    logger.info('***** Stripe Environment Variable Ends here *****');
    // Fetch active products from Stripe
    const products = await stripe.products.list({ active: true });
    // Fetch prices for all products in parallel
    const productsWithPrices = await Promise.all(
      products.data.map(async (product) => {
        const prices = await stripe.prices.list({ product: product.id, active: true });
        return {
          id: product.id,
          name: product.name,
          description: product.description,
          prices: prices.data.map((price) => ({
            id: price.id,
            amount: price.unit_amount / 100, // Convert to a human-readable amount
            currency: price.currency,
            recurring: price.recurring ? price.recurring.interval : null,
          })),
        };
      })
    );

    // Construct a single metadata object to include all products and their prices
    const metadata = {
      title: 'Stripe',
      products: productsWithPrices.map((product) => ({
        product_id: product.id,
        product_name: product.name,
        product_description: product.description,
        prices: product.prices.map((price) => ({
          price_id: price.id,
          amount: price.amount,
          currency: price.currency,
          recurring: price.recurring,
        }))
      })),
    };

    logger.info("META DATA:::", JSON.stringify(metadata.products))

    // Check if the gateway already exists in the database
    const gatewayExists = await fetchRecord(client, {
      table: "gateway",
      column: "title",
      value: metadata.title,
    });

    if (!gatewayExists) {
      // Insert the new record into the Gateways table with metadata
      const record = {
        title: metadata.title,
        metadata: JSON.stringify(metadata),
      };

      await createRecord(client, { table: "Gateway", record });
      logger.info(`Inserted gateway: ${metadata.title}`);
    } else {
      logger.info(`Gateway already exists: ${metadata.title} Updating here`);
      //****Updates the gateway if it's already exist...****//
      const updateQuery = `UPDATE gateway SET metadata = $1 WHERE title = $2 RETURNING *`;
      const response = await client.query(updateQuery, [JSON.stringify(metadata), metadata.title]);
      logger.info(`Updated gateway: ${metadata.title}`, response.rows[0]);
    }
  } catch (error) {
    console.error("Error seeding gateways:", error.message);
  }
}

module.exports = { seedGateways };
require("dotenv").config();
const { CONSTANTS } = require("../src/constant/constant");
const { subscriptionFeatures } = require('../src/data/text/subscriptionFeatures');
const { logger } = require("../src/utils/logger");

// Fetch a record by table, column, and value
async function fetchRecord(client, params) {
  const { table, column, value } = params;
  const query = `SELECT * FROM ${table} WHERE ${column} = $1`;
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

// Update a record in a given table
async function updateRecord(client, params) {
  const { record, table, id } = params;
  const keys = Object.keys(record).map((key, index) => `"${key}" = $${index + 1}`);
  const values = Object.values(record);

  const query = `UPDATE ${table} SET ${keys.join(", ")} WHERE id = $${values.length + 1} RETURNING *;`;

  values.push(id);

  const response = await client.query(query, values);
  return response.rows[0];
}

// Helper function to build a subscription record
function buildSubscriptionRecord(product, price, features, subscriptionOrder) {
  return {
    sub_title: product.product_name,
    plan_title: price.recurring ? price.recurring : "Free",
    price: price.amount,
    currency: price.currency,
    stripe_product_id: product.product_id,
    stripe_price_id: price.price_id,
    android_subs_id: ``,
    android_plan_id: ``,
    ios_subs_id: ``,
    ios_plan_id: ``,
    features: { data: features },
    id: product?.id,
    subscription_order: subscriptionOrder
  };
}

// Insert subscription records if they don't exist
async function seedSubscriptionsFromGateways({ client }) {
  try {
    // Fetch the "Stripe" gateway record
    const gatewayRecord = await fetchRecord(client, {
      table: "Gateway",
      column: "title",
      value: CONSTANTS.STRIPE,
    });

    if (!gatewayRecord) {
      logger.info("Stripe gateway record not found.");
      return;
    }

    // Parse the metadata to get product and pricing information
    const metadata = gatewayRecord.metadata;
    const products = metadata.products;
    logger.info("PRODUCTS:::", JSON.stringify(products));

    let count = 2;
    let newProducts = [];

    for (const product of products) {
      let newProduct = {};
      if (product?.product_name === 'Free') {
        newProduct = { ...product, id: 1 };
      } else {
        newProduct = { ...product, id: count };
        count++;
      }
      newProducts.push(newProduct);

      for (const price of newProduct.prices) {
        logger.info(price);
        // Check if the subscription already exists
        const subscriptionExists = await fetchRecord(client, {
          table: "subscription",
          column: "stripe_product_id",
          value: newProduct.product_id,
        });
        const { features, order: subscriptionOrder } = getSubscriptionDetails(price.recurring);
        logger.info(`inside ${price.recurring || "free"} plan`);

        // Build the subscription record before checking if it exists
        const subscriptionRecord = buildSubscriptionRecord(newProduct, price, features, subscriptionOrder);

        if (!subscriptionExists) {
          // Insert a new subscription record
          const orderExist = await fetchRecord(client, {
            table: "subscription",
            column: "id",
            value: newProduct.id,
          });

          if (orderExist) {
            logger.info(`Updating existing subscription for order ID: ${subscriptionOrder}`);
            await updateRecord(client, { table: "subscription", record: subscriptionRecord, id: orderExist.id });
          } else {
            await createRecord(client, { table: "subscription", record: subscriptionRecord });
            logger.info(`Inserted subscription for product: ${newProduct.product_name}`);
          }
        } else {
          // Update the existing subscription
          logger.info(`Subscription already exists for product: ${newProduct.product_name}`);
          await updateRecord(client, { table: "subscription", record: subscriptionRecord, id: subscriptionExists.id });
        }
      }
    }
  } catch (error) {
    console.error("Error seeding subscriptions from gateway:", error.message);
  }
}

function getSubscriptionDetails(recurring) {
  const subscriptionMap = {
    null: { features: subscriptionFeatures["free"].features, order: 1 },
    year: { features: subscriptionFeatures["yearly"].features, order: 3 },
    month: { features: subscriptionFeatures["monthly"].features, order: 2 },
  };

  return subscriptionMap[recurring] || { features: [], order: null };
}

module.exports = { seedSubscriptionsFromGateways };
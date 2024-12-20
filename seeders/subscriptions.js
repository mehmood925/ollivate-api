require("dotenv").config();
const { subscriptionFeatures } = require('../src/data/text/subscriptionFeatures');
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

// Helper function to get subscription features based on recurrence
function getSubscriptionFeatures(recurring) {
    if (recurring === null) {
      return [
        "Spaced Repetition of Questions",
        "Responsive Question Design",
        "Personalized Progress Tracking",
        "Access to >6000 questions",
        "5 Hearts a day",
        "10 notes",
        "25 starred questions",
        "Practice Quizzes/Exams capped at 10 questions",
      ];
    }
    if (recurring === "month") {
      return [
        "Spaced Repetition of Questions",
        "Responsive Question Design",
        "Personalized Progress Tracking",
        "Access to >6000 questions",
        "Unlimited Hearts",
        "Olli Super",
        "Unlimited note taking",
        "Unlimited starring of questions",
        "Review previous lessons at any time",
        "Unlimited quizzes and tests",
        "Best chance for success!",
      ];
    }
    if (recurring === "year") {
      return [
        "Spaced Repetition of Questions",
        "Responsive Question Design",
        "Personalized Progress Tracking",
        "Access to >6000 questions",
        "Unlimited Hearts",
        "Unlimited note taking",
        "Unlimited starring of questions",
        "Unlimited quizzes and tests",
        "Review previous lessons at any time",
      ];
    }
    return [];
  }
  
  // Helper function to check if a subscription exists
  async function checkSubscriptionExists(client, product_id) {
    return fetchRecord(client, {
      table: "Subscriptions",
      column: "stripe_product_id",
      value: product_id,
    });
  }
  
  // Helper function to build a subscription record
  function buildSubscriptionRecord(product, price, features) {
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
    };
  }
  
 // Insert subscription records if they don't exist
async function seedSubscriptionsFromGateways({ client }) {
    try {
      // Fetch the "Stripe" gateway record
      const gatewayRecord = await fetchRecord(client, {
        table: "Gateways",
        column: "title",
        value: "Stripe",
      });
  
      if (!gatewayRecord) {
        console.log("Stripe gateway record not found.");
        return;
      }
  
      // Parse the metadata to get product and pricing information
      const metadata = gatewayRecord.metadata;
      const products = metadata.products;
  
      for (const product of products) {
        for (const price of product.prices) {
          // Check if the subscription already exists
          const subscriptionExists = await fetchRecord(client, {
            table: "subscriptions",
            column: "stripe_product_id",
            value: product.productId,
          });
  
          if (!subscriptionExists) {
            // Find features and durationDays based on the recurrence
            let features = [];
  
            if (price.recurring === null) {
              // Free Plan
              features = subscriptionFeatures['free'].features;
            } else if (price.recurring === "month") {
              // Monthly Plan
              features = subscriptionFeatures['monthly'].features;
            } else if (price.recurring === "year") {
              // Yearly Plan
              features =  subscriptionFeatures['yearly'].features;
            }
  
            const subscriptionRecord = buildSubscriptionRecord(product, price, features)
            // Insert the subscription record into the database
            await createRecord(client, { table: "subscriptions", record: subscriptionRecord });
            console.log(`Inserted subscription for product: ${product.product_name}`);
          } else {
            console.log(`Subscription already exists for product: ${product.productName}`);
          }
        }
      }
    } catch (error) {
      console.error("Error seeding subscriptions from gateways:", error.message);
    }
  }
module.exports = { seedSubscriptionsFromGateways };

require("dotenv").config();
const { CONSTANTS } = require("../src/constant/constant");
const { packageFeatures } = require('../src/data/text/packageFeatures');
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

function capitalizeFirstLetter(string) {
  return string.charAt(0).toUpperCase() + string.slice(1);
}

function formaPackageName(input) {
    return input.replace(/\s+/g, "_").toLowerCase();
  }

const packageLabels = {
    'starter_pack': 'Cheapest Offer',
    'rookie_pack': 'Save $50',
    'pro_pack': 'Save $200 Instantly'
}

// Helper function to build a package record
function buildPackageRecord(product, price, features, package_order, credits, package_extra_details) {
  return {
    plan_title: product.product_name,
    sub_title: packageLabels[formaPackageName(product.product_name)],
    price: price.amount,
    currency: price.currency,
    stripe_product_id: product.product_id,
    stripe_price_id: price.price_id,
    features: { data: features },
    id: product?.id,
    package_order,
    credits,
    package_extra_details,
  };
}

// Insert package records if they don't exist
async function seedPackagesFromGateways({ client }) {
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
    const products = metadata.products
      .map((product) => {
        const validPrices = product.prices.filter(
          (price) => (price.recurring === null && (product.product_name.toLowerCase() !== "free" && price.amount !== 0))
        );

        return validPrices.length > 0
          ? {
            product_id: product.product_id,
            product_name: product.product_name,
            product_description: product.product_description,
            prices: validPrices,
          }
          : null;
      })
      .filter(Boolean);

   

    logger.info("PRODUCTS:::", JSON.stringify(products));

    const packageIdMap = { starter_pack: 1, rookie_pack: 2, pro_pack: 3 };

    for (const product of products) {
      for (const price of product.prices) {
        const packageName = formaPackageName(product.product_name)
        const { features, order: packageOrder, credits, package_extra_details } = getPackagesDetails(packageName);

        const assignedId = packageIdMap[packageName];
        if (assignedId) {
          const packageRecord = {
            ...buildPackageRecord(product, price, features, packageOrder, credits, package_extra_details),
            id: assignedId,
          };
          const packageExists = await fetchRecord(client, {
            table: "package",
            column: "id",
            value: assignedId,
          });

          if (!packageExists) {
            // Insert new record
            await createRecord(client, { table: "package", record: packageRecord });
            logger.info(`Inserted package for product: ${product.product_name}`);
          } else {
            // Update the existing package
            logger.info(`Updated package for product: ${product.product_name}`);
            await updateRecord(client, { table: "package", record: packageRecord, id: assignedId });
          }
        }
      }
    }
  } catch (error) {
    console.error("Error seeding packages from gateway:", error.message);
  }
}

function getPackagesDetails(name) {
  const packageMap = {
    "starter_pack": { features: packageFeatures["starter_pack"].features, order: 1, credits: 1, package_extra_details: {
      info: "",
      text_color: "#175CD3",
      background_color: "#EFF8FF",
      border_color:"#B2DDFF",
    } },
    "rookie_pack": { features: packageFeatures["rookie_pack"].features, order: 2, credits: 10, package_extra_details: {
      info: "",
      text_color: "#067647",
      background_color: "#ECFDF3",
      border_color: '#ABEFC6',
    }  },
    "pro_pack": { features: packageFeatures["pro_pack"].features, order: 3, credits: 20, package_extra_details: {
      info: 'BEST CHOICE',
      text_color: "#067647",
      background_color: "#ECFDF3",
      border_color: '#ABEFC6',
    } },
  };

  return packageMap[name] || { features: [], order: null };
}

module.exports = { seedPackagesFromGateways };

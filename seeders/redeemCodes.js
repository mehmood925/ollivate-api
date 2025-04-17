const redeemCodes = require('../src/data/text/redeemCodes');

const seedRedeemCode = async (params) => {
  try {
    const { client } = params;

    for (const redCode of redeemCodes) {
      const subscriptionQuery = await client.query(
        'SELECT id FROM "subscription" WHERE sub_title=$1',
        [redCode.subscription_title]
      );

      const subscription = subscriptionQuery.rows.pop();
      if (!subscription) {
        console.warn(`Subscription not found for title: ${redCode.subscription_title}`);
        continue;
      }

      delete redCode.subscription_title;
      redCode.subscription_id = subscription.id;

      const columns = Object.keys(redCode);
      const values = Object.values(redCode);
      const placeholders = columns.map((_, idx) => `$${idx + 1}`);

      const insertQuery = `
        INSERT INTO "redeem_code" (${columns.join(',')})
        VALUES (${placeholders.join(',')})
        ON CONFLICT (subscription_id, code, valid_from, valid_until) DO NOTHING;
      `;

      await client.query(insertQuery, values);
      console.info("Seeded Redeem Codes Data...")
    }
  } catch (error) {
    console.error("Error in seeding redeem codes:", error);
  }
};

module.exports = { seedRedeemCode };

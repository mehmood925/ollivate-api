const offerCodes = require('../src/data/text/offerCodes');

const seedOfferCodes = async (params) => {
  try {
    const { client } = params;

    for (const offerCode of offerCodes) {
      const subscriptionQuery = await client.query(
        'SELECT id FROM "subscription" WHERE sub_title=$1',
        [offerCode.subscription_title]
      );

      const subscription = subscriptionQuery.rows.pop();
      if (!subscription) {
        console.warn(`Subscription not found for title: ${offerCode.subscription_title}`);
        continue;
      }

      delete offerCode.subscription_title;
      offerCode.subscription_id = subscription.id;

      const columns = Object.keys(offerCode);
      const values = Object.values(offerCode);
      const placeholders = columns.map((_, idx) => `$${idx + 1}`);

      const insertQuery = `
        INSERT INTO "offer_code" (${columns.join(',')})
        VALUES (${placeholders.join(',')})
        ON CONFLICT (subscription_id, code, type) 
        DO UPDATE SET
          ios_offer_identifier = EXCLUDED.ios_offer_identifier
        WHERE offer_code.ios_offer_identifier IS DISTINCT FROM EXCLUDED.ios_offer_identifier;;
      `;

      await client.query(insertQuery, values);
    }
    console.info("Seeded offer Codes Data...")
  } catch (error) {
    console.error("Error in seeding offer codes:", error);
  }
};

module.exports = { seedOfferCodes };
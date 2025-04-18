const offerCodes = require('../src/data/text/offerCodes');

const seedOfferCodes = async (params) => {
  try {
    const { client } = params;

    for (const offerCode of offerCodes) {

      const columns = Object.keys(offerCode);
      const values = Object.values(offerCode);
      const placeholders = columns.map((_, idx) => `$${idx + 1}`);

      const insertQuery = `
        INSERT INTO "offer_code" (${columns.join(',')})
        VALUES (${placeholders.join(',')})
        ON CONFLICT (code) DO NOTHING;
      `;

      await client.query(insertQuery, values);
      console.info("Seeded offer Codes Data...")
    }
  } catch (error) {
    console.error("Error in seeding offer codes:", error);
  }
};

module.exports = { seedOfferCodes };
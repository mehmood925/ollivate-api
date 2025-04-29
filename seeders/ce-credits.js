const seedCECredits = async ({ client }) => {
    try {
      const query = `UPDATE "crna_tag" SET ce_credits = 1 WHERE type = 'topic'`;
      await client.query(query);
      console.log('================ CE credits successfully seeded for all topic tags.');
    } catch (error) {
      console.error('Error seeding CE credits in crna_tag table:', error);
    }
  };
  
  module.exports = { seedCECredits };
  
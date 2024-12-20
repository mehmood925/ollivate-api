module.exports = {
    down: `
      -- Drop the foreign key constraint on the plans table
      ALTER TABLE "plans" DROP CONSTRAINT "plans_subscription_id_fkey";
  
      -- Drop the subscriptions table
      DROP TABLE IF EXISTS "subscriptions";
  
      -- Drop the gateways table
      DROP TABLE IF EXISTS "gateways";
    `,
  };
  
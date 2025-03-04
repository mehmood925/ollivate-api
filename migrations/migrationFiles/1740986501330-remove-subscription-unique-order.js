module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'subscription') THEN
              -- Remove the unique constraint if it exists
              ALTER TABLE "subscription" DROP CONSTRAINT IF EXISTS "subscription_order_unique";
          END IF;
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'subscription') THEN
              -- Re-add the unique constraint if needed
              ALTER TABLE "subscription" ADD CONSTRAINT "subscription_order_unique" UNIQUE ("subscription_order");
          END IF;
      END $$;
    `,
  };  
module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_subscription') THEN
              -- Add the column if it does not exist
              BEGIN
                  ALTER TABLE "user_subscription" ADD COLUMN stripe_subscription_current_id VARCHAR(255) DEFAULT null;
              EXCEPTION WHEN duplicate_column THEN
                  -- Do nothing, column already exists
              END;
          END IF;
      END $$;
    `,
    
    down: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_subscription') THEN
              -- Remove the column if it exists
              ALTER TABLE "user_subscription" DROP COLUMN IF EXISTS stripe_subscription_current_id;
          END IF;
      END $$;
    `,
  };
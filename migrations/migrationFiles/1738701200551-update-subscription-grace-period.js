module.exports = {
    up: `
      DO $$
      BEGIN
          IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_subscription') THEN
              BEGIN
                  ALTER TABLE "user_subscription" ADD COLUMN IF NOT EXISTS "grace_period_active" BOOLEAN DEFAULT FALSE;
              EXCEPTION WHEN duplicate_column THEN
                  -- Do nothing if column already exists
              END;
  
              BEGIN
                  ALTER TABLE "user_subscription" ADD COLUMN IF NOT EXISTS "grace_period_end" TIMESTAMP NULL;
              EXCEPTION WHEN duplicate_column THEN
                  -- Do nothing if column already exists
              END;
  
              BEGIN
                  ALTER TABLE "user_subscription" ADD COLUMN IF NOT EXISTS "grace_period_reason" VARCHAR(255) NULL;
              EXCEPTION WHEN duplicate_column THEN
                  -- Do nothing if column already exists
              END;
          END IF;
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_subscription') THEN
              ALTER TABLE "user_subscription" DROP COLUMN IF EXISTS "grace_period_active";
              ALTER TABLE "user_subscription" DROP COLUMN IF EXISTS "grace_period_end";
              ALTER TABLE "user_subscription" DROP COLUMN IF EXISTS "grace_period_reason";
          END IF;
      END $$;
    `,
  };
  
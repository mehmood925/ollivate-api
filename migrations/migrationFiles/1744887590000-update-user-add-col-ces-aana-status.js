module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Create enum type if not exists
              IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'aana_status_enum') THEN
                  CREATE TYPE aana_status_enum AS ENUM ('verified', 'unverified');
              END IF;
  
              -- Add columns
              ALTER TABLE "user"
              ADD COLUMN IF NOT EXISTS ce_credits INTEGER DEFAULT 0;
  
              ALTER TABLE "user"
              ADD COLUMN IF NOT EXISTS aana_status aana_status_enum;
          END IF;
      END $$;
    `,
    down: `
      DO $$
      BEGIN
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              ALTER TABLE "user"
              DROP COLUMN IF EXISTS ce_credits;
  
              ALTER TABLE "user"
              DROP COLUMN IF EXISTS aana_status;
          END IF;
  
          -- Optionally drop the enum type
          IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'aana_status_enum') THEN
              DROP TYPE aana_status_enum;
          END IF;
      END $$;
    `,
  };
  
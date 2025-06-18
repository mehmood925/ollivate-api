module.exports = {
    up: `
      -- Add columns to user table if they don't exist
      DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT FROM information_schema.columns 
          WHERE table_name = 'user' AND column_name = 'free_trial_availed'
        ) THEN
          ALTER TABLE "user"
          ADD COLUMN free_trial_availed BOOLEAN NOT NULL DEFAULT FALSE;
        END IF;
  
        IF NOT EXISTS (
          SELECT FROM information_schema.columns 
          WHERE table_name = 'user' AND column_name = 'trial_start_date'
        ) THEN
          ALTER TABLE "user"
          ADD COLUMN trial_start_date TIMESTAMP;
        END IF;
  
        IF NOT EXISTS (
          SELECT FROM information_schema.columns 
          WHERE table_name = 'user' AND column_name = 'trial_end_date'
        ) THEN
          ALTER TABLE "user"
          ADD COLUMN trial_end_date TIMESTAMP;
        END IF;

      -- Add ENUM type if not exists
      IF NOT EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'free_trial_status_enum'
      ) THEN
        CREATE TYPE free_trial_status_enum AS ENUM ('pending', 'active', 'expired');
      END IF;

      -- Add free_trial_status column
      IF NOT EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_name = 'user' AND column_name = 'free_trial_status'
      ) THEN
        ALTER TABLE "user"
        ADD COLUMN free_trial_status free_trial_status_enum DEFAULT 'pending';
      END IF;

      END $$;
    `,
    down: `
      -- Remove columns from user table if they exist
      ALTER TABLE IF EXISTS "user"
      DROP COLUMN IF EXISTS free_trial_status,
      DROP COLUMN IF EXISTS trial_end_date,
      DROP COLUMN IF EXISTS trial_start_date,
      DROP COLUMN IF EXISTS free_trial_availed;
     

      -- Drop enum type only if it exists
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'free_trial_status_enum') THEN
          DROP TYPE free_trial_status_enum;
        END IF;
      END $$;

    `,
  };
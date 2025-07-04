module.exports = {
  up: `
    -- 0. Drop columns if they exist
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='subscription' AND column_name='trial_period_unit'
      ) THEN
        ALTER TABLE subscription DROP COLUMN trial_period_unit;
      END IF;
      IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='subscription' AND column_name='stripe_trial_period_value'
      ) THEN
        ALTER TABLE subscription DROP COLUMN stripe_trial_period_value;
      END IF;
      IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='subscription' AND column_name='apple_trial_period_value'
      ) THEN
        ALTER TABLE subscription DROP COLUMN apple_trial_period_value;
      END IF;
      IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='subscription' AND column_name='android_trial_period_value'
      ) THEN
        ALTER TABLE subscription DROP COLUMN android_trial_period_value;
      END IF;
    END $$;

    -- 1. Drop enum type if it exists
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'trial_period_unit_enum') THEN
        DROP TYPE trial_period_unit_enum;
      END IF;
    END $$;

    -- 2. Create enum type
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'trial_period_unit_enum') THEN
        CREATE TYPE trial_period_unit_enum AS ENUM ('day', 'week', 'month', 'year');
      END IF;
    END $$;

    -- 3. Add trial_period_unit column
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='subscription' AND column_name='trial_period_unit'
      ) THEN
        ALTER TABLE subscription ADD COLUMN trial_period_unit trial_period_unit_enum;
      END IF;
    END $$;

    -- 4. Add stripe_trial_period_value column
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='subscription' AND column_name='stripe_trial_period_value'
      ) THEN
        ALTER TABLE subscription ADD COLUMN stripe_trial_period_value INTEGER;
      END IF;
    END $$;

    -- 5. Add apple_trial_period_value column
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='subscription' AND column_name='apple_trial_period_value'
      ) THEN
        ALTER TABLE subscription ADD COLUMN apple_trial_period_value INTEGER;
      END IF;
    END $$;

    -- 6. Add android_trial_period_value column
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='subscription' AND column_name='android_trial_period_value'
      ) THEN
        ALTER TABLE subscription ADD COLUMN android_trial_period_value INTEGER;
      END IF;
    END $$;

    -- 7. Set default values only for rows where sub_title is not 'Free', but do not update android_trial_period_value
    UPDATE subscription
    SET trial_period_unit = 'day',
        stripe_trial_period_value = 14,
        apple_trial_period_value = 14
    WHERE sub_title IS DISTINCT FROM 'Free';
  `,
  down: `
   
  `,
}; 

module.exports = {
  up: `
    DO $$
    BEGIN
      -- Create enum type if not exists
      IF NOT EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'last_active_platform_enum'
      ) THEN
        CREATE TYPE last_active_platform_enum AS ENUM ('web', 'android', 'ios');
      END IF;
    END$$;

    -- Add last_active_platform column if it doesn't exist
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'user' AND column_name = 'last_active_platform'
      ) THEN
        ALTER TABLE "user" 
        ADD COLUMN last_active_platform last_active_platform_enum DEFAULT NULL;
      END IF;
    END$$;
  `,

  down: `
    -- Remove column if exists
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'user' AND column_name = 'last_active_platform'
      ) THEN
        ALTER TABLE "user" DROP COLUMN last_active_platform;
      END IF;
    END$$;

    -- Drop enum type
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'last_active_platform_enum'
      ) THEN
        DROP TYPE last_active_platform_enum;
      END IF;
    END$$;
  `
};
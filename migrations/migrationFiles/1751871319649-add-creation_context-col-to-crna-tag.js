/**
 * Migration to add a creation_context column with a custom enum type to the crna_tag table.
 * 
 * The migration does two things:
 * 1. Creates a new enum type 'creation_context_enum' with values 'duplicate' and 'evaluation-form'
 * 2. Adds a 'creation_context' column to the 'crna_tag' table using the new enum type
 * 
 * The down migration reverses these changes by:
 * 1. Dropping the 'creation_context' column from the 'crna_tag' table
 * 2. Removing the 'creation_context_enum' type
 */
module.exports = {
  up: `
    DO $$
    BEGIN
      -- Create enum type if not exists
      IF NOT EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'creation_context_enum'
      ) THEN
        CREATE TYPE creation_context_enum AS ENUM ('duplicate', 'evaluation-form');
      END IF;
    END$$;

    -- Add creation_context column if it doesn't exist
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'crna_tag' AND column_name = 'creation_context'
      ) THEN
        ALTER TABLE "crna_tag" 
        ADD COLUMN creation_context creation_context_enum DEFAULT NULL;
      END IF;
    END$$;
  `,

  down: `
    -- Remove column if exists
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'crna_tag' AND column_name = 'creation_context'
      ) THEN
        ALTER TABLE "crna_tag" DROP COLUMN creation_context;
      END IF;
    END$$;

    -- Drop enum type if exists
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'creation_context_enum'
      ) THEN
        DROP TYPE creation_context_enum;
      END IF;
    END$$;
  `
};
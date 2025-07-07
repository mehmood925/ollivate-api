/**
 * Migration to add a parent_type column with a custom enum type to the crna_tag table.
 * 
 * The migration does two things:
 * 1. Creates a new enum type 'tag_parent_type_enum' with values 'duplicate' and 'evaluation-form'
 * 2. Adds a 'parent_type' column to the 'crna_tag' table using the new enum type
 * 
 * The down migration reverses these changes by:
 * 1. Dropping the 'parent_type' column from the 'crna_tag' table
 * 2. Removing the 'tag_parent_type_enum' type
 */
module.exports = {
  up: `
    DO $$
    BEGIN
      -- Create enum type if not exists
      IF NOT EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'tag_parent_type_enum'
      ) THEN
        CREATE TYPE tag_parent_type_enum AS ENUM ('duplicate', 'evaluation-form');
      END IF;
    END$$;

    -- Add parent_type column if it doesn't exist
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'crna_tag' AND column_name = 'parent_type'
      ) THEN
        ALTER TABLE "crna_tag" 
        ADD COLUMN parent_type tag_parent_type_enum DEFAULT NULL;
      END IF;
    END$$;
  `,

  down: `
    -- Remove column if exists
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'crna_tag' AND column_name = 'parent_type'
      ) THEN
        ALTER TABLE "crna_tag" DROP COLUMN parent_type;
      END IF;
    END$$;

    -- Drop enum type if exists
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'tag_parent_type_enum'
      ) THEN
        DROP TYPE tag_parent_type_enum;
      END IF;
    END$$;
  `
};
module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Perform the table alterations here
              ALTER TABLE "user"
              ADD COLUMN IF NOT EXISTS state VARCHAR(120) DEFAULT NULL,
              ADD COLUMN IF NOT EXISTS school_id INTEGER DEFAULT NULL,
              ADD COLUMN IF NOT EXISTS graduation_year INTEGER DEFAULT NULL;
              --ADD CONSTRAINT "fk_school" FOREIGN KEY ("school_id") REFERENCES "school" ("id") ON DELETE CASCADE;
              IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_school' 
          AND table_name = 'user'
    ) THEN
        ALTER TABLE "user"
        ADD CONSTRAINT "fk_school" FOREIGN KEY ("school_id") REFERENCES "school" ("id") ON DELETE CASCADE;
    END IF;
          END IF;
      END $$;
    `,
    down: `
       DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Perform the table alterations here
              ALTER TABLE "user"
              DROP COLUMN IF EXISTS state,
              DROP COLUMN IF EXISTS school_id,
              DROP COLUMN IF EXISTS graduation_year;
          END IF;
      END $$;
    `,
  };
  
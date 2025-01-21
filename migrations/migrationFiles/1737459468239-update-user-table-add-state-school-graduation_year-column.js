module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Perform the table alterations here
              ALTER TABLE "user"
              ADD COLUMN IF NOT EXISTS state VARCHAR(120) DEFAULT NULL,
              ADD COLUMN IF NOT EXISTS school VARCHAR(150) DEFAULT NULL,
              ADD COLUMN IF NOT EXISTS graduation_year INTEGER DEFAULT NULL;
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
              DROP COLUMN IF EXISTS school,
              DROP COLUMN IF EXISTS graduation_year;
          END IF;
      END $$;
    `,
  };
  
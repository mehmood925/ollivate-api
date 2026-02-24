module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Perform the table alterations here
              ALTER TABLE "user"
              ADD COLUMN IF NOT EXISTS uuid VARCHAR(120) DEFAULT NULL;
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
              DROP COLUMN IF EXISTS uuid;
          END IF;
      END $$;
    `,
  };
  
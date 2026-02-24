module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Perform the table alterations here
              ALTER TABLE "user"
              ADD COLUMN IF NOT EXISTS streak_updated_at BIGINT DEFAULT null;
          END IF;
      END $$;
    `,
    down: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Revert the table alterations here
              ALTER TABLE "user"
              DROP COLUMN IF EXISTS streak_updated_at;
          END IF;
      END $$;
    `,
  };
  
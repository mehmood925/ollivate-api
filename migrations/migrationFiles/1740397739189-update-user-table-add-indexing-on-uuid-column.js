module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Add an index on the uuid column
              CREATE INDEX IF NOT EXISTS idx_user_uuid ON "user" (uuid);
          END IF;
      END $$;
    `,
    down: `
       DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Remove the uuid index
              DROP INDEX IF EXISTS idx_user_uuid;
          END IF;
      END $$;
    `,
};
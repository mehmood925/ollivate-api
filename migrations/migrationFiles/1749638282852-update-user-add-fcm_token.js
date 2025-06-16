module.exports = {
  up: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
            -- Perform the table alterations here
            ALTER TABLE "user"
            ADD COLUMN IF NOT EXISTS fcm_token  JSONB DEFAULT '{}';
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
            DROP COLUMN IF EXISTS fcm_token;
        END IF;
    END $$;
  `,
};

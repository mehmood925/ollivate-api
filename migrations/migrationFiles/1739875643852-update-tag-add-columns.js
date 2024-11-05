module.exports = {
  up: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'tag') THEN
            -- Perform the table alterations here
            ALTER TABLE "tag"
            ADD COLUMN IF NOT EXISTS flag_reason jsonb[];
        END IF;
    END $$;
  `,
  down: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'tag') THEN
            -- Revert the table alterations here
            ALTER TABLE "tag"
            DROP COLUMN IF EXISTS flag_reason;
        END IF;
    END $$;
  `,
};

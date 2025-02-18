module.exports = {
  up: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_tag_progress') THEN
            -- Perform the table alterations here
            ALTER TABLE "user_tag_progress"
            ALTER COLUMN progress TYPE FLOAT;
        END IF;
    END $$;
  `,
  down: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_tag_progress') THEN
            -- Perform the table alterations here
            ALTER TABLE "user_tag_progress"
            ALTER COLUMN progress TYPE INTEGER;
        END IF;
    END $$;
  `,
};

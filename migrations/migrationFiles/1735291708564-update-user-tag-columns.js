module.exports = {
  up: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_tag') THEN
            -- Perform the table alterations here
            ALTER TABLE "user_tag"
            ADD COLUMN IF NOT EXISTS is_lesson_complete BOOLEAN;
        END IF;
    END $$;
  `,
  down: `
     DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_tag') THEN
            -- Perform the table alterations here
            ALTER TABLE "user_tag"
            DROP COLUMN IF EXISTS is_lesson_complete;
        END IF;
    END $$;
  `,
};

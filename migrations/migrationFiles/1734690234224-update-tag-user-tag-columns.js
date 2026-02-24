module.exports = {
  up: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'tag') THEN
            -- Perform the table alterations here
            ALTER TABLE "tag"
            DROP COLUMN IF EXISTS direct_children;
        END IF;
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_tag') THEN
            -- Perform the table alterations here
            ALTER TABLE "user_tag"
            DROP COLUMN IF EXISTS status,
            DROP COLUMN IF EXISTS total_questions,
            DROP COLUMN IF EXISTS direct_dependents,
            DROP COLUMN IF EXISTS completed_direct_dependents;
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
            ADD COLUMN IF NOT EXISTS status VARCHAR(255),
            ADD COLUMN IF NOT EXISTS total_questions INTEGER,
            ADD COLUMN IF NOT EXISTS direct_dependents INTEGER,
            ADD COLUMN IF NOT EXISTS completed_direct_dependents INTEGER;
        END IF;
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'tag') THEN
            -- Perform the table alterations here
            ALTER TABLE "tag"
            ADD COLUMN IF NOT EXISTS direct_children INTEGER;
        END IF;
    END $$;
  `,
};

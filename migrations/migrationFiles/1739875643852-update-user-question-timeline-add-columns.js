module.exports = {
  up: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_question_timeline') THEN
            -- Perform the table alterations here
            ALTER TABLE "user_question_timeline"
            ADD COLUMN IF NOT EXISTS flagged BOOLEAN DEFAULT false,
            ADD COLUMN IF NOT EXISTS flag_reason TEXT;
        END IF;
    END $$;
  `,
  down: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_question_timeline') THEN
            -- Revert the table alterations here
            ALTER TABLE "user_question_timeline"
            DROP COLUMN IF EXISTS flag_reason,
            DROP COLUMN IF EXISTS flagged;
        END IF;
    END $$;
  `,
};

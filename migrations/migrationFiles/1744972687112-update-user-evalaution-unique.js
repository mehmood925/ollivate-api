module.exports = {
    up: `
        DO $$
BEGIN
    -- Check if the table exists
    IF EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'user_evaluation_form'
    ) THEN
        -- Check if the constraint does NOT exist
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint 
            WHERE conname = 'unique_user_question_submission'
        ) THEN
            -- Add the unique constraint
            ALTER TABLE user_evaluation_form
            ADD CONSTRAINT unique_user_question_submission
            UNIQUE (user_id, topic_id, level_id, lesson_id, question_id);
        END IF;
    END IF;
END $$;

      `,
    down: `
        DO $$
        BEGIN
            -- Check if the table exists
            IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_evaluation_form') THEN
                -- Drop the constraint if it exists
                ALTER TABLE user_evaluation_form
                DROP CONSTRAINT IF EXISTS unique_user_question_submission;
            END IF;
        END $$;
      `,
};

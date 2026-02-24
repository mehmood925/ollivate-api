module.exports = {
    up: `
      DO $$
        BEGIN
            IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'dashboard_question_statistics') THEN
                IF NOT EXISTS (
                    SELECT 1 
                    FROM information_schema.table_constraints
                    WHERE constraint_name = 'unique_question_id'
                    AND table_name = 'dashboard_question_statistics'
                ) THEN
                    -- Add the unique constraint if it does not exist
                    ALTER TABLE "dashboard_question_statistics"
                    ADD CONSTRAINT unique_question_id UNIQUE (question_id);
                END IF;
            END IF;
        END $$;
    `,
    down: `
    `,
  };
  
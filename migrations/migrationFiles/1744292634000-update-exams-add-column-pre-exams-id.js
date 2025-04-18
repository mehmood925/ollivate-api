module.exports = {
  up: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'exam') THEN
            -- Perform the table alterations here
            ALTER TABLE "exam"
            ADD COLUMN IF NOT EXISTS pre_exam_id INTEGER REFERENCES "pre_exam"(id) ON DELETE CASCADE;
        END IF;
    END $$;
  `,
  down: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'exam') THEN
            -- Revert the column changes
            ALTER TABLE "exam"
            DROP COLUMN IF EXISTS pre_exam_id;
        END IF;
    END $$;
  `,
};

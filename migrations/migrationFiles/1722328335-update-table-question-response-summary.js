module.exports = {
  up: `
    ALTER TABLE question_response_summary
    ADD COLUMN IF NOT EXISTS report_count INTEGER,
    ADD COLUMN IF NOT EXISTS hint_count INTEGER,
    ADD COLUMN IF NOT EXISTS time_spent INTEGER;
    `,
  down: `
    ALTER TABLE IF EXISTS question_response_summary
    DROP COLUMN IF EXISTS report_count,
    DROP COLUMN IF EXISTS hint_count,
    DROP COLUMN IF EXISTS time_spent;
    `,
};

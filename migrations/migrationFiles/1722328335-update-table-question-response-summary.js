module.exports = {
  up: `
    ALTER TABLE question_response_summary
    ADD COLUMN report_count INTEGER,
    ADD COLUMN hint_count INTEGER,
    ADD COLUMN time_spent INTEGER;
    `,
  down: `
    ALTER TABLE question_response_summary
    DROP COLUMN IF EXISTS report_count,
    DROP COLUMN IF EXISTS hint_count,
    DROP COLUMN IF EXISTS time_spent;
    `,
};

module.exports = {
  up: `
    ALTER TABLE IF EXISTS dashboard_question_statistics
    ADD COLUMN IF NOT EXISTS category_id INTEGER;
    `,
  down: `
    ALTER TABLE IF EXISTS dashboard_question_statistics
    DROP COLUMN IF EXISTS category_id;
    `,
};

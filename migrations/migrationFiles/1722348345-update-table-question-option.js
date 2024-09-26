module.exports = {
  up: `
    ALTER TABLE question_option
    ADD COLUMN IF NOT EXISTS option_selected_count INTEGER;
    `,
  down: `
    ALTER TABLE IF EXISTS question_option
    DROP COLUMN IF EXISTS option_selected_count;
    `,
};

module.exports = {
  up: `
    ALTER TABLE IF EXISTS dashboard_question_statistics
    ALTER COLUMN title TYPE TEXT;
    
    ALTER TABLE IF EXISTS dashboard_question_statistics
    DROP COLUMN IF EXISTS category_id;

     ALTER TABLE IF EXISTS dashboard_question_statistics
    DROP COLUMN IF EXISTS correct_attempts;

     ALTER TABLE IF EXISTS dashboard_question_statistics
    DROP COLUMN IF EXISTS incorrect_attempts;
    `,
  down: `
    ALTER TABLE IF EXISTS dashboard_question_statistics
    ADD COLUMN IF NOT EXISTS incorrect_attempts INTEGER;

    ALTER TABLE IF EXISTS dashboard_question_statistics
    ADD COLUMN IF NOT EXISTS correct_attempts INTEGER;

    ALTER TABLE IF EXISTS dashboard_question_statistics
    ADD COLUMN IF NOT EXISTS category_id INTEGER;
    
    ALTER TABLE IF EXISTS dashboard_question_statistics
    ALTER COLUMN title TYPE VARCHAR(255);
    `,
};

module.exports = {
  up: `
    ALTER TABLE dashboard_question_statistics
    ALTER COLUMN title TYPE TEXT;
    `,
  down: `
    ALTER TABLE dashboard_question_statistics
    ALTER COLUMN title TYPE VARCHAR(255);
    `,
};

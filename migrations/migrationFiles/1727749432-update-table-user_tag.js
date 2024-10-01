module.exports = {
  up: `
    ALTER TABLE IF EXISTS user_tag
    ADD COLUMN IF NOT EXISTS flawless BOOLEAN;
    `,
  down: `
    ALTER TABLE IF EXISTS user_tag
    DROP COLUMN IF EXISTS flawless;
    `,
};

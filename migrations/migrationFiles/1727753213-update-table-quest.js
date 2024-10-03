module.exports = {
  up: `
    ALTER TABLE IF EXISTS quest
    ADD COLUMN IF NOT EXISTS icon TEXT;
    `,
  down: `
    ALTER TABLE IF EXISTS quest
    DROP COLUMN IF EXISTS icon;
    `,
};

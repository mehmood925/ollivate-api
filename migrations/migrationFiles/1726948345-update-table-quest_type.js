module.exports = {
  up: `
    ALTER TABLE IF EXISTS quest_type
    ADD COLUMN IF NOT EXISTS days INTEGER;

    ALTER TABLE IF EXISTS quest
    DROP COLUMN IF EXISTS expires_in;
    `,
  down: `
    ALTER TABLE IF EXISTS quest
    ADD COLUMN IF NOT EXISTS expires_in BIGINT;

    ALTER TABLE IF EXISTS quest_type
    DROP COLUMN IF EXISTS days;
    `,
};

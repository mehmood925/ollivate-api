module.exports = {
  up: `
    ALTER TABLE IF EXISTS reward_log 
    ADD COLUMN IF NOT EXISTS reward_id INTEGER NOT NULL REFERENCES "reward"(id);
    `,
  down: `
    ALTER TABLE IF EXISTS reward_log
    DROP COLUMN IF EXISTS reward_id;
    `,
};

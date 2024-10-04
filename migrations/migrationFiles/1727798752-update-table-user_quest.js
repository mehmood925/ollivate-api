module.exports = {
  up: `
    ALTER TABLE IF EXISTS user_quest
    ADD COLUMN IF NOT EXISTS reward_claimed BOOLEAN DEFAULT false;
    `,
  down: `
    ALTER TABLE IF EXISTS user_quest
    DROP COLUMN IF EXISTS reward_claimed;
    `,
};

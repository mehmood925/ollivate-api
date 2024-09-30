module.exports = {
    up: `
      ALTER TABLE tag
      ADD COLUMN IF NOT EXISTS abbreviation VARCHAR(255);
      `,
    down: `
      ALTER TABLE IF EXISTS tag
      DROP COLUMN IF EXISTS abbreviation;
      `,
  };
  
module.exports = {
  up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'crna_tag') THEN
              -- Add columns
              ALTER TABLE "crna_tag"
              ADD COLUMN IF NOT EXISTS ce_credits INTEGER DEFAULT 0;
  
          END IF;
      END $$;
    `,
  down: `
      DO $$
      BEGIN
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'crna_tag') THEN
              ALTER TABLE "crna_tag"
              DROP COLUMN IF EXISTS ce_credits;
          END IF;

      END $$;
    `,
};

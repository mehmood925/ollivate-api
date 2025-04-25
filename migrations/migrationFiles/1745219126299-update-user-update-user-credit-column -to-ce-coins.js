module.exports = {
    up: `
      DO $$
      BEGIN
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'user_credit'
          ) AND NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'ce_coins'
          ) THEN
              ALTER TABLE "user" RENAME COLUMN "user_credit" TO "ce_coins";
          END IF;
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'ce_coins'
          ) AND NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'user_credit'
          ) THEN
              ALTER TABLE "user" RENAME COLUMN "ce_coins" TO "user_credit";
          END IF;
      END $$;
    `,
};  
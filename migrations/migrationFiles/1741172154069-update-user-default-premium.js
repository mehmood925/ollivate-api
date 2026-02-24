module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the column does not exist before adding
          IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'default_premium'
          ) THEN
              ALTER TABLE "user" ADD COLUMN "default_premium" BOOLEAN DEFAULT FALSE;
          END IF;
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          -- Remove the column if it exists
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'default_premium'
          ) THEN
              ALTER TABLE "user" DROP COLUMN "default_premium";
          END IF;
      END $$;
    `,
  };
  
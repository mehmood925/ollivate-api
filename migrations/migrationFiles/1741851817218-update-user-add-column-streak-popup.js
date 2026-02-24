module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the column does not exist before adding
          IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'streak_popup'
          ) THEN
              ALTER TABLE "user" ADD COLUMN "streak_popup" BOOLEAN DEFAULT FALSE;
          END IF;
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          -- Remove the column if it exists
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'streak_popup'
          ) THEN
              ALTER TABLE "user" DROP COLUMN "streak_popup";
          END IF;
      END $$;
    `,
  };
  
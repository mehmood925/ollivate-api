module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the column does not exist before adding
          IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'exam' AND column_name = 'timer'
          ) THEN
              ALTER TABLE "exam" ADD COLUMN "timer" INT DEFAULT NULL;
          END IF;
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          -- Remove the column if it exists
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'exam' AND column_name = 'timer'
          ) THEN
              ALTER TABLE "exam" DROP COLUMN "timer";
          END IF;
      END $$;
    `,
  };
  
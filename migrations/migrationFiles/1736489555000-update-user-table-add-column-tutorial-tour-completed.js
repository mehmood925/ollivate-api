module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Perform the table alterations here
              IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'user' AND column_name = 'tutorial_tour_completed') THEN
                  ALTER TABLE "user" ADD COLUMN tutorial_tour_completed BOOLEAN DEFAULT TRUE;
              END IF;
          END IF;
      END $$;
    `,
    down: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Revert the table alterations here
              IF EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'user' AND column_name = 'tutorial_tour_completed') THEN
                  ALTER TABLE "user" DROP COLUMN tutorial_tour_completed;  
              END IF;
          END IF;
      END $$;
    `,
  };
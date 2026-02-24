module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Check if the constraint exists
              IF EXISTS (
                  SELECT 1 FROM information_schema.table_constraints 
                  WHERE constraint_name = 'fk_school' AND table_name = 'user'
              ) THEN
                  -- Drop the existing constraint with ON DELETE CASCADE
                  ALTER TABLE "user" 
                  DROP CONSTRAINT "fk_school",
                -- Re-add the constraint without ON DELETE CASCADE
                  ADD CONSTRAINT "fk_school" FOREIGN KEY ("school_id") REFERENCES "school" ("id");
              END IF;
          END IF;
      END $$;
    `,
    down: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
              -- Check if the constraint exists
              IF EXISTS (
                  SELECT 1 FROM information_schema.table_constraints 
                  WHERE constraint_name = 'fk_school' AND table_name = 'user'
              ) THEN
                  -- Drop the constraint without ON DELETE CASCADE
                  ALTER TABLE "user" DROP CONSTRAINT "fk_school";
              END IF;
          END IF;
      END $$;
    `,
};

module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the enum type does not exist, then create it
          IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'pre_exam_type_enum') THEN
              CREATE TYPE pre_exam_type_enum AS ENUM ('NCE', 'SEE');
          END IF;
  
          -- Check if the table exists before altering it
          IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'pre_exam') THEN
              -- Check if column does not exist before adding
              IF NOT EXISTS (
                SELECT 1
                FROM information_schema.columns
                WHERE table_name = 'pre_exam' AND column_name = 'type'
              ) THEN
                  ALTER TABLE "pre_exam"
                  ADD COLUMN type pre_exam_type_enum;
              END IF;
          END IF;
      END $$;
    `,
    down: `
      DO $$
      BEGIN
          IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'pre_exam') THEN
              IF EXISTS (
                SELECT 1
                FROM information_schema.columns
                WHERE table_name = 'pre_exam' AND column_name = 'type'
              ) THEN
                  ALTER TABLE "pre_exam"
                  DROP COLUMN type;
              END IF;
          END IF;
  
          -- Drop enum type if exists
          IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'pre_exam_type_enum') THEN
              DROP TYPE pre_exam_type_enum;
          END IF;
      END $$;
    `,
  };
  
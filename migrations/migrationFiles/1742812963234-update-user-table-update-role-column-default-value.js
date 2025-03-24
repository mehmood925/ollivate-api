module.exports = {
    up: `
      DO $$
      BEGIN
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'role'
          ) THEN
              ALTER TABLE "user" ALTER COLUMN "role" DROP NOT NULL;
          END IF;
      END $$;
    `,

    down: `
      DO $$
      BEGIN
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'role'
          ) THEN
              ALTER TABLE "user" ALTER COLUMN "role" SET NOT NULL;
          END IF;
      END $$;
    `,
};
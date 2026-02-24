module.exports = {
    up: `
      DO $$
      BEGIN
          -- Add user_credit column if it doesn't exist
          IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'user_credit'
          ) THEN
              ALTER TABLE "user" ADD COLUMN "user_credit" NUMERIC DEFAULT 0 CHECK (user_credit >= 0);
          END IF;

          -- Add package_id column if it doesn't exist
          IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'package_id'
          ) THEN
              ALTER TABLE "user" ADD COLUMN "package_id" INTEGER DEFAULT NULL;
          END IF;
      END $$;
    `,

    down: `
      DO $$
      BEGIN
          -- Remove user_credit column if it exists
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'user_credit'
          ) THEN
              ALTER TABLE "user" DROP COLUMN "user_credit";
          END IF;

          -- Remove package_id column if it exists
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user' AND column_name = 'package_id'
          ) THEN
              ALTER TABLE "user" DROP COLUMN "package_id";
          END IF;
      END $$;
    `,
};

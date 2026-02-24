module.exports = {
    up: `
      DO $$ 
      BEGIN
          -- Ensure user_payment table exists before modifying it
          IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_payment') THEN
              
              -- Make subscription_id nullable
              EXECUTE 'ALTER TABLE "user_payment" ALTER COLUMN "subscription_id" DROP NOT NULL';

              -- Add package_id column if it doesn't exist
              IF NOT EXISTS (
                  SELECT 1 FROM information_schema.columns 
                  WHERE table_name = 'user_payment' AND column_name = 'package_id'
              ) THEN
                  EXECUTE 'ALTER TABLE "user_payment" ADD COLUMN "package_id" INTEGER NULL REFERENCES "package"("id")';
              END IF;

          END IF;
      END $$;
    `,

    down: `
      DO $$ 
      BEGIN
          -- Ensure user_payment table exists before modifying it
          IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_payment') THEN

              -- Remove package_id column if it exists
              IF EXISTS (
                  SELECT 1 FROM information_schema.columns 
                  WHERE table_name = 'user_payment' AND column_name = 'package_id'
              ) THEN
                  EXECUTE 'ALTER TABLE "user_payment" DROP COLUMN "package_id"';
              END IF;

              -- Revert subscription_id to NOT NULL
              EXECUTE 'ALTER TABLE "user_payment" ALTER COLUMN "subscription_id" SET NOT NULL';
          END IF;
      END $$;
    `,
};

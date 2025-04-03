module.exports = {
    up: `
      DO $$
      BEGIN
          -- Make subscription_id nullable
          ALTER TABLE "user_payment" 
          ALTER COLUMN "subscription_id" DROP NOT NULL;
  
          -- Add package_id column if it doesn't exist
          IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user_payment' AND column_name = 'package_id'
          ) THEN
              ALTER TABLE "user_payment" 
              ADD COLUMN "package_id" INTEGER NULL REFERENCES "package"("id");
          END IF;
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          -- Remove package_id column if it exists
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user_payment' AND column_name = 'package_id'
          ) THEN
              ALTER TABLE "user_payment" DROP COLUMN "package_id";
          END IF;
  
          -- Revert subscription_id to NOT NULL
          ALTER TABLE "user_payment" 
          ALTER COLUMN "subscription_id" SET NOT NULL;
      END $$;
    `,
  };
  
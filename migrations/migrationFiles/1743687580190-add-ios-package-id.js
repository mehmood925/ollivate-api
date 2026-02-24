module.exports = {
    up: `
      DO $$
      BEGIN
          -- Check if the column does not exist before adding
          IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'package' AND column_name = 'ios_package_id'
          ) THEN
              ALTER TABLE "package" ADD COLUMN "ios_package_id" VARCHAR(255);
          END IF;
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          -- Remove the column if it exists
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'package' AND column_name = 'ios_package_id'
          ) THEN
              ALTER TABLE "package" DROP COLUMN "ios_package_id";
          END IF;
      END $$;
    `,
};

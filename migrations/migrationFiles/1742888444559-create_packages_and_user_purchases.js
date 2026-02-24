module.exports = {
  up: `
    -- Create the packages table
    CREATE TABLE IF NOT EXISTS "package" (
      "id" SERIAL PRIMARY KEY,
      "plan_title" VARCHAR(255) NOT NULL,
      "sub_title" VARCHAR(255) NOT NULL,
      "package_extra_details" JSONB DEFAULT NULL, 
      "price" DECIMAL(10, 2) NOT NULL,
      "currency" CHAR(3) NOT NULL,
      "credits" INTEGER NOT NULL, -- Number of credits user gets on purchase
      "stripe_product_id" VARCHAR(255),
      "stripe_price_id" VARCHAR(255),
      "features" JSONB, -- JSONB field to store additional subscription features
      "package_order" INTEGER NOT NULL,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Indexing for faster lookups
    CREATE INDEX IF NOT EXISTS package_title ON "package" ("plan_title");
  `,

  down: `
    DO $$ 
    BEGIN
      -- Check if user_package exists before altering
      IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_package') THEN
          ALTER TABLE "user_package" DROP CONSTRAINT IF EXISTS "user_package_user_id_fkey";
          ALTER TABLE "user_package" DROP CONSTRAINT IF EXISTS "user_package_package_id_fkey";
          DROP TABLE IF EXISTS "user_package";
      END IF;

      -- Check if package exists before dropping
      IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'package') THEN
          DROP TABLE IF EXISTS "package";
      END IF;
    END $$;
  `,
};

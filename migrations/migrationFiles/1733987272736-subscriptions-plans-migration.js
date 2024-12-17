module.exports = {
  up: `
  
  CREATE TABLE IF NOT EXISTS "subscriptions" (
      "id" SERIAL PRIMARY KEY,
      "name" VARCHAR(255) NOT NULL, 
      "description" TEXT,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  
  CREATE TABLE IF NOT EXISTS "plans" (
      "id" SERIAL PRIMARY KEY, 
      "subscription_id" INTEGER NOT NULL REFERENCES "subscriptions"("id"),
      "name" VARCHAR(255) NOT NULL,
      "duration_days" INT,
      "price" DECIMAL(10, 2),
      "stripe_product_id" VARCHAR(255) NOT NULL,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
      CREATE INDEX IF NOT EXISTS subscriptions_name ON "subscriptions" ("name");
      CREATE INDEX IF NOT EXISTS subscriptions_created_at ON "subscriptions" ("created_at");
      CREATE INDEX IF NOT EXISTS plans_subscription_id ON "plans" ("subscription_id");
      CREATE INDEX IF NOT EXISTS plans_stripe_product_id ON "plans" ("stripe_product_id");
      CREATE INDEX IF NOT EXISTS plans_created_at ON "plans" ("created_at");
  
      
    `,
  down: `
      DROP TABLE IF EXISTS "subscriptions";
      DROP TABLE IF EXISTS "plans";
    `,
};

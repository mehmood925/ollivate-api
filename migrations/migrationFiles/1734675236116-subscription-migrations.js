module.exports = {
  up: `
     CREATE TABLE IF NOT EXISTS "gateway" (
        "id" SERIAL PRIMARY KEY,
        "title" VARCHAR(255) NOT NULL, -- Example: Stripe, PayPal, etc.
        "metadata" JSONB DEFAULT '{}'::jsonb, -- JSONB to store products, prices, and additional information
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

     -- Create the subscription table
      CREATE TABLE IF NOT EXISTS "subscription" (
          "id" SERIAL PRIMARY KEY,
          "sub_title" VARCHAR(255) NOT NULL,
          "plan_title" VARCHAR(255) NOT NULL,
          "price" DECIMAL(10, 2) NOT NULL,
          "currency" CHAR(3) NOT NULL,
          "stripe_product_id" VARCHAR(255),
          "stripe_price_id" VARCHAR(255),
          "android_subs_id" VARCHAR(255),
          "android_plan_id" VARCHAR(255),
          "ios_subs_id" VARCHAR(255),
          "ios_plan_id" VARCHAR(255),
          "features" JSONB, -- JSONB field to store additional subscription features
          "is_active" BOOLEAN DEFAULT TRUE, -- Indicates if the subscription is active
          "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

    -- gateway table Indexing
    CREATE INDEX IF NOT EXISTS gatewaystitle ON "gateway" ("title");
    CREATE INDEX IF NOT EXISTS gatewayscreated_at ON "gateway" ("created_at");
    CREATE INDEX IF NOT EXISTS gatewaysupdated_at ON "gateway" ("updated_at");

    -- Subscription table Indexing
    CREATE INDEX IF NOT EXISTS subscriptions_sub_title ON "subscription" ("sub_title"); -- Correct column name
    CREATE INDEX IF NOT EXISTS subscriptions_plan_title ON "subscription" ("plan_title");
    CREATE INDEX IF NOT EXISTS subscriptions_created_at ON "subscription" ("created_at");
    CREATE INDEX IF NOT EXISTS subscriptions_features ON "subscription" USING GIN (features);
    `,

  down: `
      DROP TABLE IF EXISTS "subscription";
      DROP TABLE IF EXISTS "gateway";
    `,
};

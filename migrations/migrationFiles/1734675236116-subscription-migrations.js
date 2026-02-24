module.exports = {
  up: `
    -- Create the gateways table
    CREATE TABLE IF NOT EXISTS "gateway" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(255) NOT NULL, -- Example: Stripe, PayPal, etc.
      "metadata" JSONB DEFAULT '{}'::jsonb, -- JSONB to store products, prices, and additional information
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Create the subscriptions table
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

    -- Create the user_subscription table
    CREATE TABLE IF NOT EXISTS "user_subscription" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "subscription_id" INTEGER NOT NULL REFERENCES "subscription"("id"),
      "subscription_date" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "auto_renewal_date" TIMESTAMP,
      "status" VARCHAR(255),
      "days_to_expire" INTEGER,
      "stripe_customer_id" VARCHAR(255),
      "stripe_subscription_id"  VARCHAR(255),
      "stripe_payment_invoice" VARCHAR(255),
      "stripe_subscription_status" VARCHAR(255),
      "stripe_payment_intent_id" VARCHAR(255),
      "stripe_subscription_scheduled_id" VARCHAR(255) NULL,
      "stripe_scheduled_start_date" TIMESTAMP NULL,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

     -- Create the UserPaymentMethod table
    CREATE TABLE IF NOT EXISTS "user_payment_method" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INTEGER NOT NULL REFERENCES "user"("id"),
      "stripe_payment_method_id" VARCHAR(255),
      "metadata" JSONB, 
      "status" VARCHAR(50),
      "stripe_payment_intent_id" VARCHAR(255),
      "type" VARCHAR(10) NOT NULL DEFAULT 'card' CHECK ("type" IN ('card', 'wallet', 'bank')),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Create the UserPayment table
    CREATE TABLE IF NOT EXISTS "user_payment" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INTEGER NOT NULL REFERENCES "user"("id"),
      "subscription_id" INTEGER NOT NULL REFERENCES "subscription"("id"),
      "amount" DECIMAL(10, 2) NOT NULL,
      "currency" CHAR(3) NOT NULL,
      "description" VARCHAR(255),
      "date" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "status" VARCHAR(50) NOT NULL DEFAULT 'inactive',
      "failed_reason" VARCHAR(50),
      "user_payment_method_id" INTEGER,
      "stripe_payment_method_id" VARCHAR(255),
      "stripe_payment_invoice" VARCHAR(255),
      "stripe_payment_intent_id" VARCHAR(255),
      "stripe_payment_customer_id" VARCHAR(255),
      "stripe_payment_subscription_id" VARCHAR(255),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

     -- Create the UserSubscriptionHistory table
    CREATE TABLE IF NOT EXISTS "user_subscription_history" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INTEGER NOT NULL REFERENCES "user"("id"),
      "subscription_id" INTEGER NOT NULL REFERENCES "subscription"("id"),
      "subscription_date" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "auto_renewal_date" TIMESTAMP,
      "status" VARCHAR(50) NOT NULL DEFAULT 'inactive',
      "days_to_expire" INTEGER,
      "stripe_customer_id" VARCHAR(255),
      "stripe_subscription_id"  VARCHAR(255),
      "stripe_payment_invoice" VARCHAR(255),
      "stripe_subscription_status" VARCHAR(255),
      "stripe_payment_intent_id" VARCHAR(255),
      "stripe_subscription_scheduled_id" VARCHAR(255),
      "stripe_scheduled_start_date" TIMESTAMP,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    DO $$
    BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscription') THEN
        
        BEGIN
          ALTER TABLE subscription ADD COLUMN subscription_order INTEGER;
        EXCEPTION WHEN duplicate_column THEN
            -- Do nothing, column already exists
        END;

        -- Add a UNIQUE constraint after adding the column
        BEGIN
            IF NOT EXISTS (
              SELECT 1 
              FROM information_schema.table_constraints 
              WHERE table_name = 'subscription' AND constraint_name = 'subscription_order_unique'
          ) THEN
              ALTER TABLE subscription ADD CONSTRAINT subscription_order_unique UNIQUE (subscription_order);
          END IF;
        END;

        BEGIN
          IF NOT EXISTS (
              SELECT 1 
              FROM information_schema.table_constraints 
              WHERE table_name = 'subscription' AND constraint_name = 'unique_subscription_conflict'
          ) THEN
              ALTER TABLE subscription ADD CONSTRAINT unique_subscription_conflict UNIQUE (id, plan_title, sub_title, subscription_order);
          END IF;
        END;

        END IF;
    END $$; 

    -- gateways table Indexing
    CREATE INDEX IF NOT EXISTS gateway_title ON "gateway" ("title");

    -- subscriptions table Indexing
    CREATE INDEX IF NOT EXISTS subscription_sub_title ON "subscription" ("sub_title");
    CREATE INDEX IF NOT EXISTS subscription_plan_title ON "subscription" ("plan_title");

    -- user_subscription table Indexing
    CREATE INDEX IF NOT EXISTS user_subscription_user_id ON "user_subscription" ("user_id");
    CREATE INDEX IF NOT EXISTS user_subscription_subscription_id ON "user_subscription" ("subscription_id");

    -- UserPaymentMethod table Indexing
    CREATE INDEX IF NOT EXISTS user_payment_method_user_id ON "user_payment_method" ("user_id");
    CREATE INDEX IF NOT EXISTS user_payment_method_status ON "user_payment_method" ("status");

    -- Indexing for user_payment table
    CREATE INDEX IF NOT EXISTS user_payment_user_id ON "user_payment" ("user_id");
    CREATE INDEX IF NOT EXISTS user_payment_subscription_id ON "user_payment" ("subscription_id");
    CREATE INDEX IF NOT EXISTS user_payment_status ON "user_payment" ("status");

    -- Indexing for user_subscription_history table
    CREATE INDEX IF NOT EXISTS user_subscription_history_user_id ON "user_subscription_history" ("user_id");
    CREATE INDEX IF NOT EXISTS user_subscription_history_subscription_id ON "user_subscription_history" ("subscription_id");
    CREATE INDEX IF NOT EXISTS user_subscription_history_status ON "user_subscription_history" ("status");

  `,
  
  down: `
    -- Remove foreign key constraints first before dropping tables
    ALTER TABLE "user_payment" DROP CONSTRAINT IF EXISTS "user_payment_user_id_fkey";
    ALTER TABLE "user_payment" DROP CONSTRAINT IF EXISTS "user_payment_subscription_id_fkey";
    ALTER TABLE "user_payment" DROP CONSTRAINT IF EXISTS "user_payment_user_payment_method_id_fkey";
    ALTER TABLE "user_subscription" DROP CONSTRAINT IF EXISTS "user_subscription_user_id_fkey";
    ALTER TABLE "user_subscription" DROP CONSTRAINT IF EXISTS "user_subscription_subscription_id_fkey";
    ALTER TABLE "user_payment_method" DROP CONSTRAINT IF EXISTS "user_payment_method_user_id_fkey";
    ALTER TABLE "user_subscription_history" DROP CONSTRAINT IF EXISTS "user_subscription_history_user_id_fkey";
    ALTER TABLE "user_subscription_history" DROP CONSTRAINT IF EXISTS "user_subscription_history_subscription_id_fkey";
    ALTER TABLE "subscription" DROP CONSTRAINT IF EXISTS  "subscription_order_unique";
    ALTER TABLE "subscription" DROP CONSTRAINT IF EXISTS  "unique_subscription_conflict";
    -- Drop the tables
    DROP TABLE IF EXISTS "user_subscription_history";
    DROP TABLE IF EXISTS "user_payment";
    DROP TABLE IF EXISTS "user_payment_method";
    DROP TABLE IF EXISTS "user_subscription";
    DROP TABLE IF EXISTS "subscription";
    DROP TABLE IF EXISTS "gateway";
  `,
};

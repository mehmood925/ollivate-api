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
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );


    -- Create the PaymentMethods table
    CREATE TABLE IF NOT EXISTS "payment_method" (
        "id" SERIAL PRIMARY KEY,
        "title" VARCHAR(255) NOT NULL,
        "method_type" VARCHAR(50),
        "stripe_payment_intent_id" VARCHAR(255),
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

     -- Create the payment_card_method table
     CREATE TABLE IF NOT EXISTS "payment_card_method" (
        "id" SERIAL PRIMARY KEY,
        "payment_method_id" INTEGER NOT NULL REFERENCES "payment_method"("id"), 
        "card_type" VARCHAR(50) NOT NULL,
        "card" VARCHAR(50) NOT NULL,
        "stripe_payment_intent_id" VARCHAR(255),
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

     -- Create the UserPaymentMethod table
    CREATE TABLE IF NOT EXISTS "user_payment_method" (
    "id" SERIAL PRIMARY KEY,
    "user_id" INTEGER NOT NULL REFERENCES "user"("id"),
    "payment_method_id" INTEGER NOT NULL REFERENCES "payment_method"("id"),
    "payment_card_method_id" INTEGER NOT NULL REFERENCES "payment_card_method"("id"),
    "metadata" JSONB, 
    "status" VARCHAR(50),
    "stripe_payment_intent_id" VARCHAR(255),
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
      "user_payment_method_id" INTEGER NOT NULL REFERENCES "user_payment_method"(id),
      "payment_method_id" INTEGER NOT NULL REFERENCES "payment_method"("id"),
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
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );





    

    -- gateways table Indexing
    CREATE INDEX IF NOT EXISTS gateway_title ON "gateway" ("title");
    CREATE INDEX IF NOT EXISTS gateway_created_at ON "gateway" ("created_at");
    CREATE INDEX IF NOT EXISTS gateway_updated_at ON "gateway" ("updated_at");

    -- subscriptions table Indexing
    CREATE INDEX IF NOT EXISTS subscription_sub_title ON "subscription" ("sub_title");
    CREATE INDEX IF NOT EXISTS subscription_plan_title ON "subscription" ("plan_title");
    CREATE INDEX IF NOT EXISTS subscription_created_at ON "subscription" ("created_at");
    CREATE INDEX IF NOT EXISTS subscription_features ON "subscription" USING GIN (features);

    -- user_subscription table Indexing
    CREATE INDEX IF NOT EXISTS user_subscription_user_id ON "user_subscription" ("user_id");
    CREATE INDEX IF NOT EXISTS user_subscription_subscription_id ON "user_subscription" ("subscription_id");
    CREATE INDEX IF NOT EXISTS user_subscription_stripe_customer_id ON "user_subscription" ("stripe_customer_id");
    CREATE INDEX IF NOT EXISTS user_subscription_stripe_subscription_id ON "user_subscription" ("stripe_subscription_id");
    CREATE INDEX IF NOT EXISTS user_subscription_stripe_payment_intent_id ON "user_subscription" ("stripe_payment_intent_id");
    CREATE INDEX IF NOT EXISTS user_subscription_subscription_date ON "user_subscription" ("subscription_date");
    CREATE INDEX IF NOT EXISTS user_subscription_auto_renewal_date ON "user_subscription" ("auto_renewal_date");

     -- PaymentMethods table Indexing
    CREATE INDEX IF NOT EXISTS payment_methods_title ON "payment_method" ("title");
    CREATE INDEX IF NOT EXISTS payment_methods_methodType ON "payment_method" ("method_type");
    CREATE INDEX IF NOT EXISTS payment_methods_created_at ON "payment_method" ("created_at");


    -- PaymentCardMethod table Indexing
    CREATE INDEX IF NOT EXISTS payment_card_method_payment_method_Id ON "payment_card_method" ("payment_method_id");
    CREATE INDEX IF NOT EXISTS payment_card_method_card_type ON "payment_card_method" ("card_type");
    CREATE INDEX IF NOT EXISTS payment_card_method_card ON "payment_card_method" ("card");
    CREATE INDEX IF NOT EXISTS payment_card_method_created_at ON "payment_card_method" ("created_at");

    -- UserPaymentMethod table Indexing
    CREATE INDEX IF NOT EXISTS user_payment_method_user_id ON "user_payment_method" ("user_id");
    CREATE INDEX IF NOT EXISTS user_payment_method_id ON "user_payment_method" ("payment_method_id");
    CREATE INDEX IF NOT EXISTS user_payment_method_payment_card_method_id ON "user_payment_method" ("payment_card_method_id");
     CREATE INDEX IF NOT EXISTS user_payment_method_stripe_payment_intent_id ON "user_payment_method" ("stripe_payment_intent_id");
    CREATE INDEX IF NOT EXISTS user_payment_method_status ON "user_payment_method" ("status");
    CREATE INDEX IF NOT EXISTS user_payment_method_created_at ON "user_payment_method" ("created_at");

        -- Indexing for user_payment table
    CREATE INDEX IF NOT EXISTS user_payment_user_id ON "user_payment" ("user_id");
    CREATE INDEX IF NOT EXISTS user_payment_subscription_id ON "user_payment" ("subscription_id");
    CREATE INDEX IF NOT EXISTS user_payment_status ON "user_payment" ("status");
    CREATE INDEX IF NOT EXISTS user_payment_failed_reason ON "user_payment" ("failed_reason");
    CREATE INDEX IF NOT EXISTS user_payment_user_payment_method_id ON "user_payment" ("user_payment_method_id");
    CREATE INDEX IF NOT EXISTS user_payment_payment_method_id ON "user_payment" ("payment_method_id");
    CREATE INDEX IF NOT EXISTS user_payment_stripe_payment_intent_id ON "user_payment" ("stripe_payment_intent_id");
    CREATE INDEX IF NOT EXISTS user_payment_stripe_payment_customer_id ON "user_payment" ("stripe_payment_customer_id");
    CREATE INDEX IF NOT EXISTS user_payment_stripe_payment_subscription_id ON "user_payment" ("stripe_payment_subscription_id");
    CREATE INDEX IF NOT EXISTS user_payment_created_at ON "user_payment" ("created_at");
    CREATE INDEX IF NOT EXISTS user_payment_updated_at ON "user_payment" ("updated_at");

     -- Indexing for user_subscription_history table
    CREATE INDEX IF NOT EXISTS user_subscription_history_user_id ON "user_subscription_history" ("user_id");
    CREATE INDEX IF NOT EXISTS user_subscription_history_subscription_id ON "user_subscription_history" ("subscription_id");
    CREATE INDEX IF NOT EXISTS user_subscription_history_status ON "user_subscription_history" ("status");
    CREATE INDEX IF NOT EXISTS user_subscription_history_auto_renewal_date ON "user_subscription_history" ("auto_renewal_date");
    CREATE INDEX IF NOT EXISTS user_subscription_history_stripe_payment_intent_id ON "user_subscription_history" ("stripe_payment_intent_id");
    CREATE INDEX IF NOT EXISTS user_subscription_history_stripe_customer_id ON "user_subscription_history" ("stripe_customer_id");
    CREATE INDEX IF NOT EXISTS user_subscription_history_stripe_subscription_id ON "user_subscription_history" ("stripe_subscription_id");
    CREATE INDEX IF NOT EXISTS user_subscription_history_created_at ON "user_subscription_history" ("created_at");
    CREATE INDEX IF NOT EXISTS user_subscription_history_updated_at ON "user_subscription_history" ("updated_at");

   
  `,
  down: `
    DROP TABLE IF EXISTS "user_subscription_history";
    DROP TABLE IF EXISTS "user_payment";
    DROP TABLE IF EXISTS "user_payment_method";
    DROP TABLE IF EXISTS "payment_card_method";
    DROP TABLE IF EXISTS "payment_method";
    DROP TABLE IF EXISTS "user_subscription";
    DROP TABLE IF EXISTS "subscription";
    DROP TABLE IF EXISTS "gateway";
  `,
};

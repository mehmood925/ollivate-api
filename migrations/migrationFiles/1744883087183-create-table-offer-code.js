module.exports = {
    up: `
      CREATE TABLE IF NOT EXISTS "offer_code" (
        "id" SERIAL PRIMARY KEY,
        "subscription_id" INT NOT NULL,
        "code" VARCHAR(60) NOT NULL,
        "discount" NUMERIC(6, 2) NOT NULL, -- supports up to 9999.99
        "url" VARCHAR(150) DEFAULT NULL,
        "type" VARCHAR(60) NOT NULL,
        "stripe_promotion_code_id" VARCHAR(60) DEFAULT NULL,
        "stripe_coupon_id" INTEGER DEFAULT NULL,
        "ios_max_redemptions" INT DEFAULT NULL,
        "android_max_redemptions" INT DEFAULT NULL,
        "stripe_max_redemptions" INT DEFAULT NULL,
        "ios_redemptions_count" INT DEFAULT 0,
        "android_redemptions_count" INT DEFAULT 0,
        "stripe_redemptions_count" INT DEFAULT 0,
        "ios_valid_from" TIMESTAMP DEFAULT NULL,
        "ios_valid_until" TIMESTAMP DEFAULT NULL,
        "android_valid_from" TIMESTAMP DEFAULT NULL,
        "android_valid_until" TIMESTAMP DEFAULT NULL,
        "stripe_valid_from" TIMESTAMP DEFAULT NULL,
        "stripe_valid_until" TIMESTAMP DEFAULT NULL,
        "is_active_for_stripe" BOOLEAN NOT NULL DEFAULT FALSE,
        "is_active_for_ios" BOOLEAN NOT NULL DEFAULT FALSE,
        "is_active_for_android" BOOLEAN NOT NULL DEFAULT FALSE,
        "ios_only" BOOLEAN DEFAULT FALSE,
        "android_only" BOOLEAN DEFAULT FALSE,
        "stripe_only" BOOLEAN DEFAULT FALSE,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        CONSTRAINT fk_subscription FOREIGN KEY ("subscription_id") REFERENCES "subscription"("id") ON DELETE CASCADE,
        CONSTRAINT offer_code_unique_key UNIQUE ("subscription_id", "code", "type")
      );
    `,
    down: `
      DROP TABLE IF EXISTS "offer_code";
    `,
};  
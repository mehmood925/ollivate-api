module.exports = {
    up: `
      CREATE TABLE IF NOT EXISTS "redeem_code" (
        "id" SERIAL PRIMARY KEY,
        "subscription_id" INT NOT NULL,
        "platform" VARCHAR(60) NOT NULL,
        "code" VARCHAR(60) NOT NULL,
        "discount" NUMERIC(6, 2) NOT NULL, -- supports up to 9999.99
        "url" VARCHAR(150) NOT NULL,
        "valid_from" TIMESTAMP NOT NULL,
        "valid_until" TIMESTAMP NOT NULL,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        CONSTRAINT fk_subscription FOREIGN KEY ("subscription_id") REFERENCES "subscription"("id") ON DELETE CASCADE,
        CONSTRAINT redeem_code_unique_key UNIQUE ("subscription_id", "code", "valid_from", "valid_until")
      );
    `,
    down: `
      DROP TABLE IF EXISTS "redeem_code";
    `,
};  
module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "user_offer_code" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INT NOT NULL,
      "offer_code_id" INT,
      "subscription_id" INT DEFAULT NULL,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      CONSTRAINT fk_user FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE,
      CONSTRAINT fk_offer_code FOREIGN KEY ("offer_code_id") REFERENCES "offer_code"("id") ON DELETE SET NULL,
      CONSTRAINT fk_subscription FOREIGN KEY ("subscription_id") REFERENCES "subscription"("id") ON DELETE SET NULL
    );
  `,
  down: `
    DROP TABLE IF EXISTS "user_offer_code";
  `,
};
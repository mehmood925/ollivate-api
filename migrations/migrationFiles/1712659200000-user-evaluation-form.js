module.exports = {
  up: `
      CREATE TABLE IF NOT EXISTS "user_evaluation_form" (
        "id" SERIAL PRIMARY KEY,
        "user_id" INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        "tag_id" INTEGER NOT NULL REFERENCES "tag"(id) ,
        "form" JSONB,
        "aana_response" JSONB,
        "status" BOOL DEFAULT false,
        "ce_credits_redeemed" INTEGER DEFAULT 0,
        "message" VARCHAR(255) NOT NULL,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
      );
    `,
  down: `
      DROP TABLE IF EXISTS "user_evaluation_form";
    `,
};

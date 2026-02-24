module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "aana_certificate" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "topic_id" INTEGER NOT NULL REFERENCES "crna_tag"(id),
      "certificate" VARCHAR(120) NOT NULL,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
  `,

  down: `
    DROP TABLE IF EXISTS "aana_certificate";
  `,
};
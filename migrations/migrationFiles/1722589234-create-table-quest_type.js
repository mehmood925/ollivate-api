module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "quest_type" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(255),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    `,
  down: `
    DROP TABLE IF EXISTS "quest_type";
    `,
};

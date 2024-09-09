module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "reward" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(255),
      "is_consumable" BOOLEAN,
      "is_active" BOOLEAN,
      "created_by" INTEGER,
      "updated_by" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    CREATE INDEX IF NOT EXISTS reward_title ON "reward"("title");
    `,
  down: `
    DROP TABLE IF EXISTS "reward";
    `,
};

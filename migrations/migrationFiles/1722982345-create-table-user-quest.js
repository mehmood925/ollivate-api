module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "user_quest" (
      "id" SERIAL PRIMARY KEY,
      "user_id"  INTEGER REFERENCES "user"(id),
      "quest_id"  INTEGER REFERENCES "quest"(id),
      "quest_level_id"  INTEGER REFERENCES "quest_level"(id),
      "assigned_on" INTEGER,
      "expires_on" INTEGER,
      "achieved_value" INTEGER,
      "progress" DOUBLE PRECISION,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    CREATE INDEX IF NOT EXISTS user_quest_user_id ON "user_quest"("user_id");
    `,
  down: `
    DROP TABLE IF EXISTS "user_quest";
    `,
};

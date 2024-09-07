module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "user_quest" (
      "id" SERIAL PRIMARY KEY,
      "user_id"  INTEGER REFERENCES "user"(id),
      "quest_id"  INTEGER REFERENCES "quest"(id),
      "quest_level"  INTEGER,
      "assigned_on_epoch" BIGINT,
      "expires_on_epoch" BIGINT,
      "progress" DOUBLE PRECISION,
      "is_complete" BOOLEAN,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    CREATE INDEX IF NOT EXISTS user_quest_user_id ON "user_quest"("user_id");
    CREATE INDEX IF NOT EXISTS user_quest_quest_id ON "user_quest"("quest_id");
    `,
  down: `
    DROP TABLE IF EXISTS "user_quest";
    `,
};

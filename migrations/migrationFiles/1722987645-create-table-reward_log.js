module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "reward_log" (
      "id" SERIAL PRIMARY KEY,
      "user_id"  INTEGER REFERENCES "user"(id),
      "reward_id"  INTEGER REFERENCES "reward"(id),
      "count" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    CREATE INDEX IF NOT EXISTS reward_log_user_id ON "reward_log"("user_id");
    `,
  down: `
    DROP TABLE IF EXISTS "reward_log";
    `,
};

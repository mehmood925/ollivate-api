module.exports = {
    up: `
      CREATE TABLE IF NOT EXISTS "streak_history" (
        "id" SERIAL PRIMARY KEY,
        "user_id" INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
      );
    `,
    down: `
        DROP TABLE IF EXISTS "streak_history";
    `,
};
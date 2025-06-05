module.exports = {
    up: `
        CREATE TABLE IF NOT EXISTS crna_user_quest_history (
            "id" SERIAL PRIMARY KEY,
            "user_id" INTEGER NOT NULL REFERENCES "user"(id),
            "quest_id" INTEGER NOT NULL REFERENCES "quest"(id),
            "stage_id" INTEGER NOT NULL REFERENCES "quest_stage"(id),
            "assigned_on" BIGINT NOT NULL,
            "expired_on" BIGINT NOT NULL,
            "progress" INTEGER NOT NULL DEFAULT 0,
            "completed" BOOLEAN NOT NULL DEFAULT FALSE,
            "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `,
    down: `
      DROP TABLE IF EXISTS crna_user_quest_history;
    `,
  };
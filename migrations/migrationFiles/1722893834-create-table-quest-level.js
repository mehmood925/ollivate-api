module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "quest_level" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(255),
      "quest_id"  INTEGER REFERENCES "quest"(id),
      "reward_id"  INTEGER REFERENCES "reward"(id),
      "is_active" BOOLEAN,
      "criteria_value" JSONB,
      "reward_value" INTEGER,
      "created_by" INTEGER,
      "updated_by" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    CREATE INDEX IF NOT EXISTS quest_level_quest_id ON "quest_level"("quest_id");
    `,
  down: `
    DROP TABLE IF EXISTS "quest_level";
    `,
};

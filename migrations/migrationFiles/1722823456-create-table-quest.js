module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "quest" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(255),
      "label" VARCHAR(255),
      "reward_id"  INTEGER REFERENCES "reward"(id),
      "type_id"  INTEGER REFERENCES "quest_type"(id),
      "stages" JSONB,
      "expires_in" BIGINT,
      "is_active" BOOLEAN,
      "created_by" INTEGER,
      "updated_by" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    CREATE INDEX IF NOT EXISTS stages_stage1_reward_value ON "quest" (((stages->'stage1'->>'reward_value')::int));
    CREATE INDEX IF NOT EXISTS stages_stage2_reward_value ON "quest" (((stages->'stage2'->>'reward_value')::int));
    CREATE INDEX IF NOT EXISTS stages_stage3_reward_value ON "quest" (((stages->'stage3'->>'reward_value')::int));
    CREATE INDEX IF NOT EXISTS stages_stage4_reward_value ON "quest" (((stages->'stage4'->>'reward_value')::int));
    CREATE INDEX IF NOT EXISTS stages_stage5_reward_value ON "quest" (((stages->'stage5'->>'reward_value')::int));
    `,
  down: `
    DROP TABLE IF EXISTS "quest";
    `,
};

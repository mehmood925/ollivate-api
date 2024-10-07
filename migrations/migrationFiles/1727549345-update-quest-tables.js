module.exports = {
  up: `
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns 
        WHERE table_name = 'quest'
        AND column_name = 'stages'
      )
      THEN
        ALTER TABLE "quest"
        DROP COLUMN stages;
      END IF;
    END $$;

    CREATE TABLE IF NOT EXISTS "quest_stage" (
      "id" SERIAL PRIMARY KEY,
      "quest_id" INTEGER NOT NULL REFERENCES "quest"(id),
      "title" VARCHAR(255) NOT NULL,
      "criteria" VARCHAR(255) NOT NULL,
      "reward_value" INTEGER,
      "duration" INTEGER DEFAULT NULL,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    
    CREATE INDEX IF NOT EXISTS quest_stage_quest_id ON "quest_stage"("quest_id");
    CREATE INDEX IF NOT EXISTS quest_stage_title ON "quest_stage"("title");

    CREATE TABLE IF NOT EXISTS "stage_value" (
      "id" SERIAL PRIMARY KEY,
      "stage_id" INTEGER NOT NULL REFERENCES "quest_stage"(id),
      "action_item" VARCHAR(255) NOT NULL,
      "value" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    
    CREATE INDEX IF NOT EXISTS stage_value_stage_id ON "stage_value"("stage_id");

    -- Separate ALTER TABLE statements
    ALTER TABLE IF EXISTS user_quest
    DROP COLUMN IF EXISTS quest_level;

    ALTER TABLE IF EXISTS user_quest
    ADD COLUMN IF NOT EXISTS stage_id INTEGER NOT NULL REFERENCES "quest_stage"(id);

    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns 
        WHERE table_name = 'user_quest'
        AND column_name = 'assigned_on_epoch'
      )
      THEN
        ALTER TABLE "user_quest"
        RENAME COLUMN assigned_on_epoch TO assigned_on;
      END IF;
    END $$;

    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns 
        WHERE table_name = 'user_quest'
        AND column_name = 'expires_on_epoch'
      )
      THEN
        ALTER TABLE "user_quest"
        RENAME COLUMN expires_on_epoch TO expires_on;
      END IF;
    END $$;

    -- Handle reward_log column addition
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns 
        WHERE table_name = 'reward_log'
        AND column_name = 'reward_id'
      )
      THEN
        ALTER TABLE reward_log 
        ADD COLUMN reward_id INTEGER NOT NULL REFERENCES "reward"(id);
      END IF;
    END $$;
  `,
  down: `
    -- Separate ALTER TABLE statements
    ALTER TABLE IF EXISTS reward_log
    DROP COLUMN IF EXISTS reward_id;

    ALTER TABLE IF EXISTS user_quest
    RENAME COLUMN assigned_on TO assigned_on_epoch;

    ALTER TABLE IF EXISTS user_quest
    RENAME COLUMN expires_on TO expires_on_epoch;

    ALTER TABLE IF EXISTS user_quest
    DROP COLUMN IF EXISTS stage_id;

    ALTER TABLE IF EXISTS user_quest
    ADD COLUMN quest_level INTEGER;

    DROP TABLE IF EXISTS "stage_value";

    DROP TABLE IF EXISTS "quest_stage";

    ALTER TABLE IF EXISTS quest
    ADD COLUMN stages JSONB;
  `,
};

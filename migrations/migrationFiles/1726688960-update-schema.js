module.exports = {
  up: `
    ALTER TABLE IF EXISTS tag
    ADD COLUMN IF NOT EXISTS version VARCHAR(7),
    ADD COLUMN IF NOT EXISTS code VARCHAR(255),
    ADD COLUMN IF NOT EXISTS linked_xp INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS images_url TEXT,
    ADD COLUMN IF NOT EXISTS hint TEXT,
    ADD COLUMN IF NOT EXISTS rationale TEXT,
    ADD COLUMN IF NOT EXISTS hint_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS report_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS time_spent BIGINT DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total_attempts INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS correct_attempts INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS incorrect_attempts INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS direct_children INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL;

    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns 
        WHERE table_name = 'tag'
        AND column_name = 'tag_search_index'
      )
      THEN
        ALTER TABLE "tag"
        ALTER COLUMN "tag_search_index" DROP NOT NULL,
        DROP COLUMN IF EXISTS tag_search_index;
      END IF;
    END $$;
    
    ALTER TABLE IF EXISTS tag 
    DROP COLUMN IF EXISTS parent_id,
    DROP COLUMN IF EXISTS question_version,
    DROP COLUMN IF EXISTS question_code,
    DROP COLUMN IF EXISTS lesson_version,
    DROP COLUMN IF EXISTS lesson_xp,
    DROP COLUMN IF EXISTS question_topic_id;

    
    -- Create ENUM type first if it doesn't already exist
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'option_status_enum') THEN
        CREATE TYPE option_status_enum AS ENUM('correct', 'incorrect');
      END IF;
    END$$;

    ALTER TABLE IF EXISTS question_option
    ADD COLUMN IF NOT EXISTS option_status option_status_enum;


    ALTER TABLE IF EXISTS user_tag
    ADD COLUMN IF NOT EXISTS direct_dependents INTEGER default 0,
    ADD COLUMN IF NOT EXISTS completed_direct_dependents INTEGER default 0,
    DROP COLUMN IF EXISTS parent_id;

    ALTER TABLE IF EXISTS "user_response" DROP COLUMN if exists parent_id;
    ALTER TABLE IF EXISTS "user_question_timeline" DROP COLUMN if exists parent_id;
    ALTER TABLE IF EXISTS "user_questions_backlog" DROP COLUMN if exists tag_search_index;
    ALTER TABLE IF EXISTS "user_questions_backlog" DROP COLUMN if exists question_code;


    CREATE TABLE IF NOT EXISTS "tag_tag_rel" (
      "id" SERIAL PRIMARY KEY,
      "tag_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "parent_id" INTEGER REFERENCES "tag"(id),
      "tag_search_index" VARCHAR(255),
      "type" VARCHAR(255),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    
    CREATE INDEX IF NOT EXISTS tag_tag_rel_tag_id ON "tag_tag_rel" ("tag_id");
    CREATE INDEX IF NOT EXISTS tag_tag_rel_parent_id ON "tag_tag_rel" ("parent_id");
    CREATE INDEX IF NOT EXISTS tag_tag_rel_tag_search_index ON "tag_tag_rel" ("tag_search_index");

  `,
  
  down: `
    ALTER TABLE IF EXISTS tag
    DROP COLUMN IF EXISTS version,
    DROP COLUMN IF EXISTS code,
    DROP COLUMN IF EXISTS linked_xp,
    DROP COLUMN IF EXISTS images_url,
    DROP COLUMN IF EXISTS hint,
    DROP COLUMN IF EXISTS rationale,
    DROP COLUMN IF EXISTS hint_count,
    DROP COLUMN IF EXISTS report_count,
    DROP COLUMN IF EXISTS time_spent,
    DROP COLUMN IF EXISTS total_attempts,
    DROP COLUMN IF EXISTS correct_attempts,
    DROP COLUMN IF EXISTS incorrect_attempts,
    DROP COLUMN IF EXISTS direct_children,
    DROP COLUMN IF EXISTS updated_at;


    ALTER TABLE IF EXISTS question_option
    DROP COLUMN IF EXISTS option_status;

    DROP TABLE IF EXISTS "tag_tag_rel";

    ALTER TABLE IF EXISTS user_questions_backlog 
    DROP COLUMN IF EXISTS question_code;

    ALTER TABLE IF EXISTS user_question_timeline 
    DROP COLUMN IF EXISTS question_code;

    ALTER TABLE IF EXISTS user_tag
    DROP COLUMN IF EXISTS direct_dependents,
    DROP COLUMN IF EXISTS completed_direct_dependents,
    DROP COLUMN IF EXISTS parent_id,
    DROP COLUMN IF EXISTS type,
    DROP COLUMN IF EXISTS created_at,
    DROP COLUMN IF EXISTS updated_at;

    ALTER TABLE IF EXISTS TAG
    DROP COLUMN IF EXISTS tag_search_index;

  `,
};

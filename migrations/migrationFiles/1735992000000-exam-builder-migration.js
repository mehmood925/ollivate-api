module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "exam" (
        "id" SERIAL PRIMARY KEY,
        "user_id" INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        "title" VARCHAR(255) NOT NULL,
        "is_game_mode" BOOLEAN DEFAULT FALSE,
        "question_count" INTEGER DEFAULT 0 NOT NULL,
        "starred" BOOLEAN DEFAULT FALSE,
        "notes" BOOLEAN DEFAULT FALSE,
        "is_deleted" BOOLEAN DEFAULT FALSE,
        "hierarchy" JSONB,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE INDEX IF NOT EXISTS exam_title ON "exam" ("title");

    CREATE TABLE IF NOT EXISTS "exam_topic" (
      "exam_id" INTEGER NOT NULL REFERENCES "exam"(id) ON DELETE CASCADE,
      "topic_id" INTEGER NOT NULL REFERENCES "tag"(id) ON DELETE CASCADE,
      PRIMARY KEY ("exam_id", "topic_id"),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    ); 
   
    CREATE TABLE IF NOT EXISTS "user_tag_progress" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      "key" VARCHAR(255),
      "tag_id" INTEGER NOT NULL,
      "total_questions" INTEGER NOT NULL,
      "answered_questions" INTEGER NOT NULL,
      "progress" INTEGER NOT NULL,
      "xp_achieved" INTEGER NOT NULL,
      "questions" JSONB,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE INDEX IF NOT EXISTS user_tag_progress_key ON "user_tag_progress" ("key");
    CREATE INDEX IF NOT EXISTS user_tag_progress_user_id ON "user_tag_progress" ("user_id");
    CREATE INDEX IF NOT EXISTS user_tag_progress_tag_id ON "user_tag_progress" ("tag_id");

  `,
  down: `
    DO $$ 
    BEGIN 
      IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_tag_progress') THEN
        DROP INDEX IF EXISTS "user_tag_progress_tag_id";
        DROP INDEX IF EXISTS "user_tag_progress_user_id";
        DROP INDEX IF EXISTS "user_tag_progress_key";
      END IF;
      DROP TABLE IF EXISTS "user_tag_progress";
      DROP TABLE IF EXISTS "exam_topic";
     
      IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'exam') THEN
        DROP INDEX IF EXISTS "exam_title";
        DROP TABLE IF EXISTS "exam";
      END IF;
    END $$;
  `,
};

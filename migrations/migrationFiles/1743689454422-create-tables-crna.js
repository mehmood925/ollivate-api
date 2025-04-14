module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "crna_tag" (
      "id" SERIAL PRIMARY KEY,
      "title" TEXT NOT NULL,
      "type" VARCHAR(50) NOT NULL,
      "total_no_of_questions" INTEGER,
      "format" VARCHAR(15),
      "status" VARCHAR(15),
      "icon" TEXT,
      "version" VARCHAR(7),
      "code" VARCHAR(255),
      "linked_xp" INTEGER DEFAULT 0,
      "images_url" jsonb,
      "hint" TEXT,
      "rationale" TEXT,
      "abbreviation" VARCHAR(255),
      "total_attempts" INTEGER DEFAULT 0,
      "correct_attempts" INTEGER DEFAULT 0,
      "incorrect_attempts" INTEGER DEFAULT 0,
      "hint_count" INTEGER DEFAULT 0,
      "report_count" INTEGER DEFAULT 0,
      "time_spent" BIGINT DEFAULT 0,
      "flag_reason" jsonb[],
      "reference" TEXT,
      "sort_order" INTEGER,
      "total_notes" INTEGER,
      "created_by" INTEGER,
      "updated_by" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "crna_tag_tag_rel" (
      "id" SERIAL PRIMARY KEY,
      "tag_id" INTEGER NOT NULL REFERENCES "crna_tag"(id),
      "parent_id" INTEGER REFERENCES "crna_tag"(id),
      "tag_search_index" TEXT,
      "type" VARCHAR(255) NOT NULL,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "crna_question_option" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "crna_tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "option" TEXT NOT NULL,
      "option_selected_count" INTEGER DEFAULT 0,
      "option_status" VARCHAR(25) NOT NULL,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "crna_user_question_timeline" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "crna_tag"(id),
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "status" VARCHAR(25) NOT NULL,
      "total_time_spent" BIGINT,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "crna_user_questions_backlog" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "crna_tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "response_status" VARCHAR(25) NOT NULL,
      "view_count" INTEGER,
      "wrong_count" INTEGER,
      "report_count" INTEGER,
      "state" VARCHAR(255),
      "next_schedule_time_epoc" BIGINT,
      "last_time_asked_epoc" BIGINT,
      "hint_shown" BOOLEAN NOT NULL,
      "last_state" VARCHAR(25),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

     CREATE TABLE IF NOT EXISTS "crna_user_response" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "crna_tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "option_id" INTEGER NOT NULL ,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS "crna_user_starred" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "tag_id" INTEGER NOT NULL REFERENCES "crna_tag"(id),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "crna_user_note" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "tag_id" INTEGER NOT NULL REFERENCES "crna_tag"(id),
      "content" TEXT,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "crna_user_tag" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "tag_id" INTEGER NOT NULL REFERENCES "crna_tag"(id),
      "tag_type" VARCHAR(255) NOT NULL,
      "flawless" BOOLEAN,
      "is_lesson_complete" BOOLEAN DEFAULT false,
      "user_answer_count" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE INDEX IF NOT EXISTS crna_tag_title ON "crna_tag"("title");
    CREATE INDEX IF NOT EXISTS crna_tag_type ON "crna_tag"("type");

    CREATE INDEX IF NOT EXISTS crna_tag_tag_rel_tag_id ON "crna_tag_tag_rel" ("tag_id");
    CREATE INDEX IF NOT EXISTS crna_tag_tag_rel_parent_id ON "crna_tag_tag_rel" ("parent_id");
    CREATE INDEX IF NOT EXISTS crna_tag_tag_rel_tag_search_index ON "crna_tag_tag_rel" ("tag_search_index");
    CREATE INDEX IF NOT EXISTS crna_tag_tag_rel_type ON "crna_tag_tag_rel" ("type");
    
    CREATE INDEX IF NOT EXISTS crna_question_option_question_id ON crna_question_option (question_id);
    
    CREATE INDEX IF NOT EXISTS crna_user_question_timeline_user_id ON crna_user_question_timeline (user_id);
    CREATE INDEX IF NOT EXISTS crna_user_question_timeline_question_id ON crna_user_question_timeline (question_id);
    
    CREATE INDEX IF NOT EXISTS crna_user_questions_backlog_response_status ON "crna_user_questions_backlog"("response_status");
    CREATE INDEX IF NOT EXISTS crna_user_questions_backlog_user_id ON "crna_user_questions_backlog"("user_id");
    CREATE INDEX IF NOT EXISTS crna_user_questions_backlog_question_id ON "crna_user_questions_backlog"("question_id");
    
    CREATE INDEX IF NOT EXISTS crna_user_response_user_id ON crna_user_response (user_id);
    CREATE INDEX IF NOT EXISTS crna_user_response_question_id ON crna_user_response (question_id);
    
    CREATE INDEX IF NOT EXISTS crna_user_starred_user_id ON crna_user_starred (user_id);
    CREATE INDEX IF NOT EXISTS crna_user_starred_tag_id ON crna_user_starred (tag_id);
    
    CREATE INDEX IF NOT EXISTS crna_user_note_user_id ON crna_user_note (user_id);
    CREATE INDEX IF NOT EXISTS crna_user_note_tag_id ON crna_user_note (tag_id);
    
    CREATE INDEX IF NOT EXISTS crna_user_tag_user_id ON crna_user_tag (user_id);
    CREATE INDEX IF NOT EXISTS crna_user_tag_tag_id ON crna_user_tag (tag_id);
    CREATE INDEX IF NOT EXISTS crna_user_tag_flawless ON crna_user_tag (flawless);
    CREATE INDEX IF NOT EXISTS crna_user_tag_is_lesson_complete ON crna_user_tag (is_lesson_complete);
    
    `,
  down: `
        DROP TABLE IF EXISTS "crna_user_tag";
        DROP TABLE IF EXISTS "crna_user_note";
        DROP TABLE IF EXISTS "crna_user_starred";
        DROP TABLE IF EXISTS "crna_user_response";
        DROP TABLE IF EXISTS "crna_user_questions_backlog";
        DROP TABLE IF EXISTS "crna_user_question_timeline";
        DROP TABLE IF EXISTS "crna_question_option";
        DROP TABLE IF EXISTS "crna_tag_tag_rel";
        DROP TABLE IF EXISTS "crna_tag";
    `,
};

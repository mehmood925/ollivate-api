module.exports = {
    up: `
      CREATE TABLE IF NOT EXISTS "srna_tag" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(500) NOT NULL,
      "type" VARCHAR(50) NOT NULL,
      "total_no_of_questions" INTEGER,
      "format" VARCHAR(15),
      "status" active_inactive_status_enum,
      "icon" VARCHAR(500),
      "version" VARCHAR(7),
      "code" VARCHAR(255),
      "linked_xp" INTEGER DEFAULT 0,
      "images_url" TEXT,
      "hint" TEXT,
      "rationale" TEXT,
      "abbreviation" VARCHAR(255),
      "total_attempts" INTEGER DEFAULT 0,
      "correct_attempts" INTEGER DEFAULT 0,
      "incorrect_attempts" INTEGER DEFAULT 0,
      "direct_children" INTEGER DEFAULT 0,
      "hint_count" INTEGER DEFAULT 0,
      "report_count" INTEGER DEFAULT 0,
      "time_spent" BIGINT DEFAULT 0,
      "created_by" INTEGER,
      "updated_by" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "srna_question_option" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "option" VARCHAR(500) NOT NULL,
      "option_selected_count" INTEGER,
      "option_status" correct_incorrect_status_enum,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "srna_user_response" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "option_id" INTEGER NOT NULL ,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "srna_user_questions_backlog" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "response_status" correct_incorrect_status_enum,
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

    CREATE TABLE IF NOT EXISTS "srna_user_question_timeline" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "status" correct_incorrect_status_enum,
      "total_time_spent" BIGINT,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "srna_user_tag" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "tag_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "status" completed_inprogress_status,
      "tag_type" VARCHAR(255) NOT NULL,
      "user_answer_count" INTEGER,
      "total_questions" INTEGER,
      "flawless" BOOLEAN,
      "direct_dependents" INTEGER default 0,
      "completed_direct_dependents" INTEGER default 0,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    `,
    down: `
        DROP TABLE IF EXISTS "srna_tag";
    `,
  };
  
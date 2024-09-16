module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "user" (
        "id" SERIAL PRIMARY KEY,
        "first_name" VARCHAR(255) NOT NULL,
        "last_name" VARCHAR(255) NOT NULL,
        "display_name" VARCHAR(255) NOT NULL,
        "email" VARCHAR(255) NOT NULL,
        "password" VARCHAR(255) NOT NULL,
        "xp_achieved" INTEGER NOT NULL,
        "position" VARCHAR(255) NOT NULL,
        "last_active_time" BIGINT NOT NULL,
        "streak_days" INTEGER NOT NULL,
        "email_verification_otp" VARCHAR(255),
        "email_verification_otp_expiry" BIGINT,
        "email_verified" BOOLEAN NOT NULL,
        "forget_password_otp" VARCHAR(255),
        "forget_password_otp_expiry" BIGINT,
        "forget_password_otp_verified" BOOLEAN NOT NULL,
        "reset_password_expiry" BIGINT,
        "onboarding_status" VARCHAR(255) NOT NULL,
        "onboarding_stage" INTEGER,
        "terms_and_conditions_accepted" BOOLEAN NOT NULL,
        "email_notifications" BOOLEAN NOT NULL,
        "is_active" BOOLEAN NOT NULL,
        "role" VARCHAR(255) NOT NULL,
        "last_lesson_completed_at" BIGINT,
        "created_by" INTEGER,
        "updated_by" INTEGER,
        "is_streak_notification_sent" BOOLEAN,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS "user_token" (
        "id" SERIAL PRIMARY KEY,
        "user_id" INTEGER NOT NULL REFERENCES "user"(id),
        "token" VARCHAR(255) NOT NULL,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "tag" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(500) NOT NULL,
      "tag_search_index" VARCHAR(500) NOT NULL,
      "type" VARCHAR(50) NOT NULL,
      "parent_id" INTEGER REFERENCES tag(id),
      "total_no_of_questions" INTEGER,
      "format" VARCHAR(15),
      "status" VARCHAR(255) NOT NULL,
      "icon" VARCHAR(500),
      "created_by" INTEGER,
      "updated_by" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "question_version" VARCHAR(7),
      "question_code" INTEGER,
      "lesson_version" VARCHAR(7),
      "lesson_xp" INTEGER,
      "question_topic_id" INTEGER REFERENCES tag(id)
    );

    CREATE TABLE IF NOT EXISTS "question_metadata" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "statement" VARCHAR(500) NOT NULL,
      "xp_linked" INTEGER NOT NULL,
      "image_url" VARCHAR(255),
      "status" VARCHAR(8) NOT NULL,
      "hint" VARCHAR(2500),
      "rational" VARCHAR(2500),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "question_version" VARCHAR(7),
      "question_code" INTEGER
    );

    CREATE TABLE IF NOT EXISTS "question_option" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "option" VARCHAR(500) NOT NULL,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "question_answer" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "option_id" INTEGER NOT NULL REFERENCES "question_option"(id),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "user_response" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "option_id" INTEGER NOT NULL REFERENCES "question_option"(id),
      "parent_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "user_questions_backlog" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "tag_search_index" VARCHAR(500),
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "response_status" VARCHAR(25),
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

    CREATE TABLE IF NOT EXISTS "user_question_timeline" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "parent_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "status" VARCHAR(255) NOT NULL,
      "total_time_spent" BIGINT,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "option_response_summary" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "option_id" INTEGER NOT NULL REFERENCES "question_option"(id),
      "option_selected_count" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "question_response_summary" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "total_attempts" INTEGER,
      "correct_attempts" INTEGER,
      "incorrect_attempts" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "user_tag" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "tag_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "parent_id" INTEGER REFERENCES "tag"(id),
      "status" VARCHAR(255) NOT NULL,
      "tag_type" VARCHAR(255) NOT NULL,
      "user_answer_count" INTEGER,
      "total_questions" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "upload_history" (
      "id" SERIAL PRIMARY KEY,
      "creation_time" BIGINT,
      "total_tag_count" INTEGER,
      "status" VARCHAR(255) NOT NULL,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    ALTER TABLE "tag"
      ALTER COLUMN "question_code" TYPE VARCHAR(100) USING "question_code"::VARCHAR;
    
    ALTER TABLE "question_metadata"
      ALTER COLUMN "question_code" TYPE VARCHAR(100) USING "question_code"::VARCHAR;
    
    
    CREATE INDEX IF NOT EXISTS user_email ON "user"("email");
    CREATE INDEX IF NOT EXISTS user_token_user_id ON user_token("user_id");
    CREATE INDEX IF NOT EXISTS tag_title ON tag("title");
    CREATE INDEX IF NOT EXISTS tag_search_index ON tag("tag_search_index");
    CREATE INDEX IF NOT EXISTS tag_type ON tag("type");
    CREATE INDEX IF NOT EXISTS question_type ON question_metadata("question_type");
    CREATE INDEX IF NOT EXISTS response_status ON user_questions_backlog("response_status");
    CREATE INDEX IF NOT EXISTS creation_time ON upload_history("creation_time");
    `,
  down: `
    DROP TABLE IF EXISTS "upload_history";
    DROP TABLE IF EXISTS "user_tag";
    DROP TABLE IF EXISTS "question_response_summary";
    DROP TABLE IF EXISTS "option_response_summary";
    DROP TABLE IF EXISTS "user_question_timeline";
    DROP TABLE IF EXISTS "user_questions_backlog";
    DROP TABLE IF EXISTS "user_response";
    DROP TABLE IF EXISTS "question_answer";
    DROP TABLE IF EXISTS "question_option";
    DROP TABLE IF EXISTS "question_metadata";
    DROP TABLE IF EXISTS "tag";
    DROP TABLE IF EXISTS "user_token";
    DROP TABLE IF EXISTS "user";
    `,
};

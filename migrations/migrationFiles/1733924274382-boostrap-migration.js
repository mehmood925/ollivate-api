module.exports = {
  up: `
    DO $$
      BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'correct_incorrect_status_enum') THEN
        CREATE TYPE "correct_incorrect_status_enum" AS ENUM('correct', 'incorrect');
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'active_inactive_status_enum') THEN
        CREATE TYPE "active_inactive_status_enum" AS ENUM('active', 'inactive');
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'completed_inprogress_status') THEN
        CREATE TYPE "completed_inprogress_status" AS ENUM('start', 'completed', 'in-progress');
      END IF;
    END $$;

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
      "phone" VARCHAR(255) DEFAULT NULL,
      "phone_verification_otp" VARCHAR(255),
      "phone_verification_otp_expiry" BIGINT,
      "phone_verified" BOOLEAN DEFAULT FALSE,
      "forget_password_otp" VARCHAR(255),
      "forget_password_otp_expiry" BIGINT,
      "forget_password_otp_verified" BOOLEAN NOT NULL,
      "reset_password_expiry" BIGINT,
      "onboarding_status" VARCHAR(255) NOT NULL,
      "onboarding_stage" INTEGER,
      "terms_and_conditions_accepted" BOOLEAN NOT NULL,
      "email_notifications" BOOLEAN NOT NULL,
      "sms_notifications" BOOLEAN DEFAULT FALSE,
      "push_notifications" BOOLEAN DEFAULT FALSE,
      "in_app_notifications" BOOLEAN DEFAULT FALSE,
      "is_active" BOOLEAN DEFAULT FALSE,
      "role" VARCHAR(255) NOT NULL,
      "last_lesson_completed_at" BIGINT,
      "is_streak_notification_sent" BOOLEAN,
      "timezone" VARCHAR(255),
      "created_by" INTEGER,
      "updated_by" INTEGER,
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

    CREATE TABLE IF NOT EXISTS "question_option" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "option" VARCHAR(500) NOT NULL,
      "option_selected_count" INTEGER,
      "option_status" correct_incorrect_status_enum,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "user_response" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "question_type" VARCHAR(25) NOT NULL,
      "option_id" INTEGER NOT NULL ,
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "user_questions_backlog" (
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

    CREATE TABLE IF NOT EXISTS "user_question_timeline" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "user_id" INTEGER NOT NULL REFERENCES "user"(id),
      "status" correct_incorrect_status_enum,
      "total_time_spent" BIGINT,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "user_tag" (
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

    CREATE TABLE IF NOT EXISTS "upload_history" (
      "id" SERIAL PRIMARY KEY,
      "creation_time" BIGINT,
      "total_tag_count" INTEGER,
      "status" completed_inprogress_status,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "dashboard_question_statistics" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER,
      "title" TEXT,
      "category_id" INTEGER,
      "category_title" VARCHAR(255),
      "option_1_title" VARCHAR(255),
      "option_1_percentage" DOUBLE PRECISION,
      "option_2_title" VARCHAR(255),
      "option_2_percentage" DOUBLE PRECISION,
      "option_3_title" VARCHAR(255),
      "option_3_percentage" DOUBLE PRECISION,
      "option_4_title" VARCHAR(255),
      "option_4_percentage" DOUBLE PRECISION,
      "report_count" INTEGER,
      "avg_time_spent" INTEGER,
      "correct_attempts_percentage" DOUBLE PRECISION,
      "hint_percentage" DOUBLE PRECISION,
      "incorrect_attempts_percentage" DOUBLE PRECISION,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "reward" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(255),
      "is_consumable" BOOLEAN,
      "is_active" BOOLEAN,
      "created_by" INTEGER,
      "updated_by" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "quest_type" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(255),
      "days" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "quest" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(255),
      "label" VARCHAR(255),
      "reward_id"  INTEGER REFERENCES "reward"(id),
      "type_id"  INTEGER REFERENCES "quest_type"(id),
      "is_active" BOOLEAN,
      "icon" TEXT,
      "created_by" INTEGER,
      "updated_by" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "reward_log" (
      "id" SERIAL PRIMARY KEY,
      "user_id"  INTEGER REFERENCES "user"(id),
      "reward_id"  INTEGER NOT NULL REFERENCES "reward"(id),
      "count" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

     CREATE TABLE IF NOT EXISTS "icons" (
      "id" SERIAL PRIMARY KEY,
      "tag_search_index" TEXT,
      "url" TEXT,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "tag_tag_rel" (
      "id" SERIAL PRIMARY KEY,
      "tag_id" INTEGER NOT NULL REFERENCES "tag"(id),
      "parent_id" INTEGER REFERENCES "tag"(id),
      "tag_search_index" TEXT,
      "type" VARCHAR(255),
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS "quest_stage" (
      "id" SERIAL PRIMARY KEY,
      "quest_id" INTEGER NOT NULL REFERENCES "quest"(id),
      "title" VARCHAR(255) NOT NULL,
      "criteria" VARCHAR(255) NOT NULL,
      "reward_value" INTEGER,
      "duration" INTEGER DEFAULT 1,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS "stage_value" (
      "id" SERIAL PRIMARY KEY,
      "stage_id" INTEGER NOT NULL REFERENCES "quest_stage"(id),
      "action_item" VARCHAR(255) NOT NULL,
      "value" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "user_quest" (
      "id" SERIAL PRIMARY KEY,
      "user_id"  INTEGER REFERENCES "user"(id),
      "quest_id"  INTEGER REFERENCES "quest"(id),
      "stage_id" INTEGER NOT NULL REFERENCES "quest_stage"(id),
      "assigned_on" BIGINT,
      "expires_on" BIGINT,
      "next_quest_id" INTEGER DEFAULT NULL,
      "next_stage_id" INTEGER DEFAULT NULL,
      "next_assigned_on" BIGINT DEFAULT NULL,
      "next_expired_on" BIGINT DEFAULT NULL,
      "progress" DOUBLE PRECISION,
      "is_complete" BOOLEAN,
      "sms_sent" BOOLEAN DEFAULT FALSE,
      "email_sent" BOOLEAN DEFAULT FALSE,
      "reward_claimed" BOOLEAN DEFAULT false,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS user_quest_history (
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

    CREATE TABLE IF NOT EXISTS notifications (
      "id" SERIAL PRIMARY KEY,
      "type" VARCHAR(255) NOT NULL,
      "title" VARCHAR(255) NOT NULL,
      "is_active" BOOLEAN DEFAULT TRUE,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS notifications_data (
      "id" SERIAL PRIMARY KEY,
      "notification_id" INTEGER NOT NULL REFERENCES "notifications"(id),
      "notification_type" VARCHAR(255) NOT NULL,
      "title" VARCHAR(255) NOT NULL,
      "subject" VARCHAR(255),
      "template" TEXT NOT NULL,
      "url" TEXT,
      "is_active" BOOLEAN DEFAULT TRUE,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

CREATE TABLE IF NOT EXISTS "subscriptions" (
    "id" SERIAL PRIMARY KEY,
    "name" VARCHAR(255) NOT NULL, 
    "description" TEXT,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "plans" (
    "id" SERIAL PRIMARY KEY, 
    "subscription_id" INTEGER NOT NULL REFERENCES "subscriptions"("id"),
    "name" VARCHAR(255) NOT NULL,
    "duration_days" INT,
    "price" DECIMAL(10, 2),
    "stripe_product_id" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


    CREATE INDEX IF NOT EXISTS idx_user_id ON user_quest_history (user_id);
    CREATE INDEX IF NOT EXISTS idx_created_at ON user_quest_history (created_at);
    CREATE INDEX IF NOT EXISTS quest_stage_quest_id ON "quest_stage"("quest_id");
    CREATE INDEX IF NOT EXISTS quest_stage_title ON "quest_stage"("title");
    CREATE INDEX IF NOT EXISTS stage_value_stage_id ON "stage_value"("stage_id");
    CREATE INDEX IF NOT EXISTS tag_tag_rel_tag_id ON "tag_tag_rel" ("tag_id");
    CREATE INDEX IF NOT EXISTS tag_tag_rel_parent_id ON "tag_tag_rel" ("parent_id");
    CREATE INDEX IF NOT EXISTS tag_tag_rel_tag_search_index ON "tag_tag_rel" ("tag_search_index");
    CREATE INDEX IF NOT EXISTS icons_tag_search_index ON "icons"("tag_search_index");
    CREATE INDEX IF NOT EXISTS reward_log_user_id ON "reward_log"("user_id");
    CREATE INDEX IF NOT EXISTS user_quest_user_id ON "user_quest"("user_id");
    CREATE INDEX IF NOT EXISTS user_quest_quest_id ON "user_quest"("quest_id");
    CREATE INDEX IF NOT EXISTS reward_title ON "reward"("title");
    CREATE INDEX IF NOT EXISTS dqs_question_id ON "dashboard_question_statistics"("question_id");
    CREATE INDEX IF NOT EXISTS dqs_avg_time_spent ON "dashboard_question_statistics"("avg_time_spent");
    CREATE INDEX IF NOT EXISTS user_phone ON "user"("phone");
    CREATE INDEX IF NOT EXISTS user_email ON "user"("email");
    CREATE INDEX IF NOT EXISTS user_token_user_id ON user_token("user_id");
    CREATE INDEX IF NOT EXISTS tag_title ON "tag"("title");
    CREATE INDEX IF NOT EXISTS tag_type ON "tag"("type");
    CREATE INDEX IF NOT EXISTS response_status ON "user_questions_backlog"("response_status");
    CREATE INDEX IF NOT EXISTS creation_time ON "upload_history"("creation_time");
    CREATE INDEX IF NOT EXISTS notifications_is_active ON notifications (is_active);
    CREATE INDEX IF NOT EXISTS notifications_data_notification_id ON notifications_data (notification_id);
    CREATE INDEX IF NOT EXISTS user_question_timeline_user_id ON user_question_timeline (user_id);
    CREATE INDEX IF NOT EXISTS user_question_timeline_question_id ON user_question_timeline (question_id);
    CREATE INDEX IF NOT EXISTS subscriptions_name ON "subscriptions" ("name");
    CREATE INDEX IF NOT EXISTS subscriptions_created_at ON "subscriptions" ("created_at");
    CREATE INDEX IF NOT EXISTS plans_subscription_id ON "plans" ("subscription_id");
    CREATE INDEX IF NOT EXISTS plans_stripe_product_id ON "plans" ("stripe_product_id");
    CREATE INDEX IF NOT EXISTS plans_created_at ON "plans" ("created_at");

    
  `,
  down: `
    DROP TABLE IF EXISTS "notifications_data";
    DROP TABLE IF EXISTS "notifications";
    DROP TABLE IF EXISTS "user_quest_history";
    DROP TABLE IF EXISTS "user_quest";
    DROP TABLE IF EXISTS "stage_value";
    DROP TABLE IF EXISTS "quest_stage";
    DROP TABLE IF EXISTS "tag_tag_rel";
    DROP TABLE IF EXISTS "icons";
    DROP TABLE IF EXISTS "reward_log";
    DROP TABLE IF EXISTS "quest";
    DROP TABLE IF EXISTS "quest_type";
    DROP TABLE IF EXISTS "reward";
    DROP TABLE IF EXISTS "dashboard_question_statistics";
    DROP TABLE IF EXISTS "upload_history";
    DROP TABLE IF EXISTS "user_tag";
    DROP TABLE IF EXISTS "user_question_timeline";
    DROP TABLE IF EXISTS "user_questions_backlog";
    DROP TABLE IF EXISTS "user_response";
    DROP TABLE IF EXISTS "question_option";
    DROP TABLE IF EXISTS "tag";
    DROP TABLE IF EXISTS "user_token";
    DROP TABLE IF EXISTS "user";
    DROP TYPE IF EXISTS "completed_inprogress_status";
    DROP TYPE IF EXISTS "active_inactive_status_enum";
    DROP TYPE IF EXISTS "correct_incorrect_status_enum";
    DROP TABLE IF EXISTS "subscriptions";
    DROP TABLE IF EXISTS "plans";
  `,
};

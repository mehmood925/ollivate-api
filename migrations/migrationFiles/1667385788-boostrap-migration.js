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
        "terms_and_conditions_accepted" BOOLEAN NOT NULL,
        "email_notifications" BOOLEAN NOT NULL,
        "isActive" BOOLEAN NOT NULL,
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
      "title" VARCHAR(255) NOT NULL,
      "tag_search_index" VARCHAR(255) NOT NULL,
      "type" VARCHAR(50) NOT NULL,
      "parent_id" INTEGER REFERENCES tag(id),
      "total_no_of_questions" INTEGER,
      "format" VARCHAR(255),
      "status" VARCHAR(255) NOT NULL,
      "icon" VARCHAR(255),
      "created_by" INTEGER,
      "updated_by" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
  );
    
    CREATE INDEX IF NOT EXISTS user_email ON "user"("email");
    CREATE INDEX IF NOT EXISTS user_token_user_id ON user_token("user_id");
    CREATE INDEX IF NOT EXISTS tag_title ON tag("title");
    CREATE INDEX IF NOT EXISTS tag_search_index ON tag("tag_search_index");
    CREATE INDEX IF NOT EXISTS tag_type ON tag("type");
    `,
  down: `
    DROP TABLE IF EXISTS "user_token";
    DROP TABLE IF EXISTS "user";
    DROP TABLE IF EXISTS "tag";
    `,
};

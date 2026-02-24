module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "user_question_notification" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INT NOT NULL,
      "last_notification_date" DATE,
      "next_notification_time" TIMESTAMP,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      CONSTRAINT "fk_user_question_notification_user" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE
    );
  `,
  down: `
    DROP TABLE IF EXISTS "user_question_notification";
  `,
}; 
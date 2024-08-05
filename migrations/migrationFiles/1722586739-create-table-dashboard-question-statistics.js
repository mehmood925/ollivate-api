module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "dashboard_question_statistics" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER,
      "title" VARCHAR(255),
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
      "correct_attempts" INTEGER,
      "correct_attempts_percentage" DOUBLE PRECISION,
      "hint_percentage" DOUBLE PRECISION,
      "incorrect_attempts" INTEGER,
      "incorrect_attempts_percentage" DOUBLE PRECISION,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    CREATE INDEX IF NOT EXISTS dqs_question_id ON "dashboard_question_statistics"("question_id");
    CREATE INDEX IF NOT EXISTS dqs_category_id ON "dashboard_question_statistics"("category_id");
    CREATE INDEX IF NOT EXISTS dqs_avg_time_spent ON "dashboard_question_statistics"("avg_time_spent");
    CREATE INDEX IF NOT EXISTS dqs_correct_attempts ON "dashboard_question_statistics"("correct_attempts");
    CREATE INDEX IF NOT EXISTS dqs_incorrect_attempts ON "dashboard_question_statistics"("incorrect_attempts");
    `,
  down: `
    DROP TABLE IF EXISTS "dashboard_question_statistics";
    `,
};

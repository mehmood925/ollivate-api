module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "crna_dashboard_question_statistics" (
      "id" SERIAL PRIMARY KEY,
      "question_id" INTEGER,
      "title" TEXT,
      "category_id" INTEGER,
      "category_title" VARCHAR(255),
      "option_1_title" TEXT,
      "option_1_percentage" DOUBLE PRECISION,
      "option_2_title" TEXT,
      "option_2_percentage" DOUBLE PRECISION,
      "option_3_title" TEXT,
      "option_3_percentage" DOUBLE PRECISION,
      "option_4_title" TEXT,
      "option_4_percentage" DOUBLE PRECISION,
      "report_count" INTEGER,
      "avg_time_spent" INTEGER,
      "correct_attempts_percentage" DOUBLE PRECISION,
      "hint_percentage" DOUBLE PRECISION,
      "incorrect_attempts_percentage" DOUBLE PRECISION,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'crna_unique_question_id'
      ) THEN
        ALTER TABLE crna_dashboard_question_statistics
        ADD CONSTRAINT crna_unique_question_id UNIQUE (question_id);
      END IF;
    END $$;

    CREATE INDEX IF NOT EXISTS cdqs_question_id ON "crna_dashboard_question_statistics"("question_id");
    CREATE INDEX IF NOT EXISTS cdqs_avg_time_spent ON "crna_dashboard_question_statistics"("avg_time_spent");
  `,
  down: `
      DROP TABLE IF EXISTS "crna_dashboard_question_statistics";
  `,
};

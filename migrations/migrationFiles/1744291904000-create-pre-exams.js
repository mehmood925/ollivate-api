
module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "pre_exam" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(255) NOT NULL,
      "questions" JSONB,
      "question_count" INTEGER NOT NULL,
      "is_deleted" BOOLEAN DEFAULT false,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
  `,
  down: `
      DROP TABLE IF EXISTS "pre_exam";
  `,
};

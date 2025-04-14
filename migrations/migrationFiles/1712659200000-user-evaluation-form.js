module.exports = {
  up: `
      CREATE TABLE IF NOT EXISTS "user_evaluation_form" (
        "id" SERIAL PRIMARY KEY,
        "user_id" INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        "topic_id" INTEGER NOT NULL REFERENCES "tag"(id) ,
        "level_id" INTEGER NOT NULL REFERENCES "tag"(id) ,
        "lesson_id" INTEGER NOT NULL REFERENCES "tag"(id) ,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
      );
    `,
  down: `
      DROP TABLE IF EXISTS "user_evaluation_form";
    `,
};

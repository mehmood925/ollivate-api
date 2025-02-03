module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "exam" (
        "id" SERIAL PRIMARY KEY,
        "name" VARCHAR(255) NOT NULL,
        "is_game_mode" BOOLEAN DEFAULT TRUE,
        "question_count" INT NOT NULL,
        "starred" BOOLEAN DEFAULT FALSE,
        "notes" BOOLEAN DEFAULT FALSE,
        "user_id" INTEGER NOT NULL,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE
    );

    -- Create the 'exam_tag' table
    CREATE TABLE IF NOT EXISTS "exam_tag" (
      "exam_id" INT,
      "tag_id" INT,
      PRIMARY KEY ("exam_id", "tag_id"),
      FOREIGN KEY ("exam_id") REFERENCES "exam"("id") ON DELETE CASCADE,
      FOREIGN KEY ("tag_id") REFERENCES "tag"("id") ON DELETE CASCADE
    );

    -- Create index on the 'exam' table for the 'name' column
    CREATE INDEX IF NOT EXISTS idx_exams_name ON "exam" ("name");

    -- Create the 'user_tag_progress' table
    CREATE TABLE IF NOT EXISTS "user_tag_progress" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INT NOT NULL,
      "key" VARCHAR(255),
      "entity_id" INT NOT NULL,
      "data" JSON,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE
    );
  `,
  down: `
  -- Drop the "user_tag_progress" table first (it depends on "user")
  DROP TABLE IF EXISTS "user_tag_progress";

  -- Drop the foreign key constraints in the "exam_tag" table
  ALTER TABLE IF EXISTS "exam_tag"
  DROP CONSTRAINT IF EXISTS "exam_tag_exam_id_fkey",  -- Drop foreign key constraint for exam_id
  DROP CONSTRAINT IF EXISTS "exam_tag_tag_id_fkey";  -- Drop foreign key constraint for tag_id

  -- Drop the primary key constraint from the "exam_tag" table
  ALTER TABLE IF EXISTS "exam_tag"
  DROP CONSTRAINT IF EXISTS "exam_tag_pkey";

  -- Drop the "exam_tag" table (it depends on "exam" and "tag")
  DROP TABLE IF EXISTS "exam_tag";

  -- Drop index on the 'exam' table
  DROP INDEX IF EXISTS idx_exams_name;

  -- Finally, drop the "exam" table (it has no dependencies in this script)
  DROP TABLE IF EXISTS "exam";
  `
};
module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "user_tutorial" (
      "id" SERIAL PRIMARY KEY,
      "user_id" INT NOT NULL,
      "title" VARCHAR(255) NOT NULL,
      "is_completed" BOOLEAN DEFAULT FALSE,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      CONSTRAINT "fk_user_tutorial_user"
        FOREIGN KEY ("user_id")
        REFERENCES "user"("id")
        ON DELETE CASCADE
        ON UPDATE CASCADE
    );
  `,
  down: `
    DROP TABLE IF EXISTS "user_tutorial";
  `,
};
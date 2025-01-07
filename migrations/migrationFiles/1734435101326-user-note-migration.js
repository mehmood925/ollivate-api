module.exports = {
    up: `
      CREATE TABLE IF NOT EXISTS "user_note" (
          "id" SERIAL PRIMARY KEY,
          "user_id" INT NOT NULL,
          "tag_id" INT NOT NULL,
          "content" TEXT, 
          "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "fk_user" FOREIGN KEY ("user_id") REFERENCES "user" ("id") ON DELETE CASCADE,
          CONSTRAINT "fk_tag" FOREIGN KEY ("tag_id") REFERENCES "tag" ("id") ON DELETE CASCADE
      );
  
      CREATE INDEX IF NOT EXISTS user_notes_user_id ON "user_note" ("user_id");
      CREATE INDEX IF NOT EXISTS user_notes_tag_id ON "user_note" ("tag_id");
    `,
    down: `
      DROP TABLE IF EXISTS "user_note";
    `,
  };
  
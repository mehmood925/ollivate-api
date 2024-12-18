module.exports = {
    up: `
      CREATE TABLE IF NOT EXISTS "user_notes" (
          "id" SERIAL PRIMARY KEY,
          "user_id" INT NOT NULL,
          "tag_id" INT NOT NULL,
          "content" TEXT, 
          "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "fk_user" FOREIGN KEY ("user_id") REFERENCES "user" ("id") ON DELETE CASCADE,
          CONSTRAINT "fk_tag" FOREIGN KEY ("tag_id") REFERENCES "tag" ("id") ON DELETE CASCADE
      );
      
      CREATE INDEX IF NOT EXISTS subscriptions_name ON "subscriptions" ("id");
      CREATE INDEX IF NOT EXISTS subscriptions_created_at ON "subscriptions" ("created_at");
  
      CREATE INDEX IF NOT EXISTS user_notes_user_id ON "user_notes" ("user_id");
      CREATE INDEX IF NOT EXISTS user_notes_tag_id ON "user_notes" ("tag_id");
    `,
    down: `
      DROP TABLE IF EXISTS "user_notes";
    `,
  };
  
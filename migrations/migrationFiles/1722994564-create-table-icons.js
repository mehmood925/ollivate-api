module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "icons" (
      "id" SERIAL PRIMARY KEY,
      "tag_search_index"  VARCHAR(255),
      "url"  TEXT,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    CREATE INDEX IF NOT EXISTS icons_tag_search_index ON "icons"("tag_search_index");
    `,
  down: `
    DROP TABLE IF EXISTS "icons";
    `,
};

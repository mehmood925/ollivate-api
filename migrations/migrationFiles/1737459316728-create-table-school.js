module.exports = {
    up: `
      CREATE TABLE IF NOT EXISTS "school" (
        "id" SERIAL PRIMARY KEY,
        "name" VARCHAR(255) NOT NULL,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
      );
    `,
    down: `
        DROP TABLE IF EXISTS "school";
    `,
  };
  
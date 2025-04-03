module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "tutorial_image" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(255) NOT NULL,
      "type" VARCHAR(255) NOT NULL,
      "order" INTEGER NOT NULL,
      "url" TEXT NOT NULL,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
  `,
  down: `
      DROP TABLE IF EXISTS "tutorial_image";
  `,
};

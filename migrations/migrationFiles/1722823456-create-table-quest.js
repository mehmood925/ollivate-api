module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS "quest" (
      "id" SERIAL PRIMARY KEY,
      "title" VARCHAR(255),
      "reward_id"  INTEGER REFERENCES "reward"(id),
      "is_active" BOOLEAN,
      "expires_in" BIGINT,
      "criteria" JSONB,
      "created_by" INTEGER,
      "updated_by" INTEGER,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    `,
  down: `
    DROP TABLE IF EXISTS "quest";
    `,
};

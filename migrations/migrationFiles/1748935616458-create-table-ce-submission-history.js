module.exports = {
    up: `
      DO $$
      BEGIN
          CREATE TABLE IF NOT EXISTS "ce_submission_history" (
            "id" SERIAL PRIMARY KEY,
            "ce_credits" INTEGER,
            "awarded_at" BIGINT,
            "user_id"  INTEGER REFERENCES "user"(id),
            "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
            "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
        );
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          DROP TABLE IF EXISTS "ce_submission_history";
      END $$;
    `,
};
  
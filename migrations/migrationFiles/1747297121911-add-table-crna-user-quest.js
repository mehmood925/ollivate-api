module.exports = {
    up: `
      DO $$
      BEGIN
          CREATE TABLE IF NOT EXISTS "crna_user_quest" (
            "id" SERIAL PRIMARY KEY,
            "user_id"  INTEGER REFERENCES "user"(id),
            "quest_id"  INTEGER REFERENCES "quest"(id),
            "stage_id" INTEGER NOT NULL REFERENCES "quest_stage"(id),
            "assigned_on" BIGINT,
            "expires_on" BIGINT,
            "next_quest_id" INTEGER DEFAULT NULL,
            "next_stage_id" INTEGER DEFAULT NULL,
            "next_assigned_on" BIGINT DEFAULT NULL,
            "next_expired_on" BIGINT DEFAULT NULL,
            "progress" DOUBLE PRECISION,
            "is_complete" BOOLEAN,
            "sms_sent" BOOLEAN DEFAULT FALSE,
            "email_sent" BOOLEAN DEFAULT FALSE,
            "reward_claimed" BOOLEAN DEFAULT false,
            "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
            "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
        );
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          DROP TABLE IF EXISTS "crna_user_quest";
      END $$;
    `,
};
  
module.exports = {
  up: `
      DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_evaluation_form') THEN
              -- Perform the table alterations here
              ALTER TABLE "user_evaluation_form"
              ADD COLUMN IF NOT EXISTS "question_id" INTEGER NOT NULL REFERENCES "tag"(id);
              ALTER TABLE "user_evaluation_form"
              ADD COLUMN IF NOT EXISTS "feedback" VARCHAR(255);
          END IF;
      END $$;
    `,
  down: `
       DO $$
      BEGIN
          -- Check if the table exists
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_evaluation_form') THEN
              -- Perform the table alterations here
              ALTER TABLE "user_evaluation_form"
              DROP COLUMN IF EXISTS "question_id";
              
              ALTER TABLE "user_evaluation_form"
              DROP COLUMN IF EXISTS "feedback";
          END IF;
      END $$;
    `,
};

module.exports = {
    up: `
      -- update column types to text. No need to write down functions as those will always throw error because they would have large data. i.e. greater than 255 characters
      DO $$
      BEGIN
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'dashboard_question_statistics') THEN
              ALTER TABLE "dashboard_question_statistics"
              ALTER COLUMN option_1_title TYPE TEXT,
              ALTER COLUMN option_2_title TYPE TEXT,
              ALTER COLUMN option_3_title TYPE TEXT,
              ALTER COLUMN option_4_title TYPE TEXT;
          END IF;

          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'question_option') THEN
              ALTER TABLE "question_option"
              ALTER COLUMN option TYPE TEXT;
          END IF;

          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'tag') THEN
              ALTER TABLE "tag"
              ALTER COLUMN title TYPE TEXT,
              ALTER COLUMN icon TYPE TEXT;
          END IF;
     
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_token') THEN
              ALTER TABLE "user_token"
              ALTER COLUMN token TYPE TEXT;
              CREATE INDEX IF NOT EXISTS user_token_user_id ON "user_token"("user_id");
              CREATE INDEX IF NOT EXISTS user_token_token ON "user_token"("token");
          END IF;

      END $$;
    
    `,
    down: ``,
  };
  
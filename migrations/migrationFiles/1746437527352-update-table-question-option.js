module.exports = {
    up: `
      DO $$
      BEGIN
          IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'question_option') THEN
              CREATE INDEX IF NOT EXISTS question_option_question_id ON "question_option"("question_id");
          END IF;
      END $$;
    
    `,
    down: ``,
  };
  
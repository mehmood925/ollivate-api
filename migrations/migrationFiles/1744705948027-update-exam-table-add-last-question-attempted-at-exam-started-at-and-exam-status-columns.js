const { CONSTANTS } = require('../../src/constant/constant')

module.exports = {
  up: `
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'exam'
      ) THEN
        ALTER TABLE "exam"
          ADD COLUMN IF NOT EXISTS exam_started_at TIMESTAMP,
          ADD COLUMN IF NOT EXISTS last_question_attempted_at TIMESTAMP,
          ADD COLUMN IF NOT EXISTS status VARCHAR(55) DEFAULT '${CONSTANTS.EXAM_COMPLETED}';
      END IF;
    END$$;
  `,

  down: `
    ALTER TABLE "exam"
      DROP COLUMN IF EXISTS exam_started_at,
      DROP COLUMN IF EXISTS last_question_attempted_at,
      DROP COLUMN IF EXISTS status;
  `
}
module.exports = {
    up: `
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.tables WHERE table_name = 'user_tag_progress'
        ) AND NOT EXISTS (
          SELECT 1 FROM information_schema.tables WHERE table_name = 'user_exam_progress'
        ) THEN
          ALTER TABLE "user_tag_progress" RENAME TO "user_exam_progress";
        END IF;
  
        IF EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'user_exam_progress' AND column_name = 'tag_id'
        ) THEN
          ALTER TABLE "user_exam_progress" RENAME COLUMN "tag_id" TO "exam_id";
        END IF;
      END $$;
    `,

    down: `
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.tables WHERE table_name = 'user_exam_progress'
        ) AND NOT EXISTS (
          SELECT 1 FROM information_schema.tables WHERE table_name = 'user_tag_progress'
        ) THEN
          ALTER TABLE "user_exam_progress" RENAME TO "user_tag_progress";
        END IF;
  
        IF EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'user_tag_progress' AND column_name = 'exam_id'
        ) THEN
          ALTER TABLE "user_tag_progress" RENAME COLUMN "exam_id" TO "tag_id";
        END IF;
      END $$;
    `,
};

module.exports = {
  up: `
    DO $$
    BEGIN
      -- Rename the table if it exists
      IF EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'user_question_notification'
      ) AND NOT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'user_notification'
      ) THEN
        ALTER TABLE public."user_question_notification" RENAME TO "user_notification";
      END IF;

      -- Add the column "notification_subtype_id" if it doesn't exist
      IF NOT EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'user_notification' AND column_name = 'notification_subtype_id'
      ) THEN
        ALTER TABLE public."user_notification"
        ADD COLUMN "notification_subtype_id" INT;
      END IF;
    END $$;
  `,

  down: `
    DO $$
    BEGIN
      -- Remove the added column if it exists
      IF EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'user_notification' AND column_name = 'notification_subtype_id'
      ) THEN
        ALTER TABLE public."user_notification"
        DROP COLUMN "notification_subtype_id";
      END IF;

      -- Rename the table back if it exists
      IF EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'user_notification'
      ) AND NOT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'user_question_notification'
      ) THEN
        ALTER TABLE public."user_notification" RENAME TO "user_question_notification";
      END IF;
    END $$;
  `,
};

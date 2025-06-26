module.exports = {
  up: `
    DO $$
    BEGIN
        IF EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = 'notifications_data'
        ) AND NOT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = 'notification_subtypes'
        ) THEN
            ALTER TABLE public."notifications_data" RENAME TO "notification_subtypes";
        END IF;
    END $$;
  `,

  down: `
    DO $$
    BEGIN
        IF EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = 'notification_subtypes'
        ) AND NOT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = 'notifications_data'
        ) THEN
            ALTER TABLE public."notification_subtypes" RENAME TO "notifications_data";
        END IF;
    END $$;
  `,
};

module.exports = {
    up: `
    DO $$
    BEGIN
        -- Check if the column "notification_type" exists in the "notifications_data" table
        IF EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'notifications_data' 
              AND column_name = 'notification_type'
        ) THEN
            ALTER TABLE "notifications_data" DROP COLUMN "notification_type";
        END IF;
    END $$;
  `,

    down: `
    DO $$
    BEGIN
        -- Check if the column "notification_type" does not exist in the "notifications_data" table
        IF NOT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'notifications_data' 
              AND column_name = 'notification_type'
        ) THEN
            ALTER TABLE "notifications_data" ADD COLUMN "notification_type" VARCHAR(255);
        END IF;
    END $$;
  `,
};

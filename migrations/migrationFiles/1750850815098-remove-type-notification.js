module.exports = {
    up: `
    DO $$
    BEGIN
        -- Check if the column "type" exists in the "notifications" table
        IF EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'notifications' 
              AND column_name = 'type'
        ) THEN
            ALTER TABLE "notifications" DROP COLUMN "type";
        END IF;
    END $$;
  `,

    down: `
    DO $$
    BEGIN
        -- Check if the column "type" does not exist in the "notifications" table
        IF NOT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'notifications' 
              AND column_name = 'type'
        ) THEN
            ALTER TABLE "notifications" ADD COLUMN "type" VARCHAR(255);
        END IF;
    END $$;
  `,
};

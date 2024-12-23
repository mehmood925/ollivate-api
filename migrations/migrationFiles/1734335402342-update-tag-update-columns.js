module.exports = {
  up: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'tag') THEN
            -- Perform the table alterations here
            UPDATE tag
            SET images_url = NULL;
            ALTER TABLE "tag"
            ALTER COLUMN images_url TYPE jsonb USING images_url::jsonb;
        END IF;
    END $$;
  `,
  down: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'tag') THEN
            -- Revert the table alterations here
            UPDATE tag
            SET images_url = NULL;
            ALTER TABLE "tag"
            ALTER COLUMN images_url TYPE TEXT;  
        END IF;
    END $$;
  `,
};

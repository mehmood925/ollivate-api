module.exports = {
    up: `
        DO $$
        BEGIN
            -- Check if the table exists
            IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'crna_user_tag') THEN
                -- Perform the table alterations here
                ALTER TABLE "crna_user_tag"
                ADD COLUMN IF NOT EXISTS "submission_date" TIMESTAMP;
            END IF;
        END $$;
      `,
    down: `
         DO $$
        BEGIN
            -- Check if the table exists
            IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'crna_user_tag') THEN
                -- Perform the table alterations here
                ALTER TABLE "crna_user_tag"
                DROP COLUMN IF EXISTS "submission_date";
            END IF;
        END $$;
      `,
  };
  
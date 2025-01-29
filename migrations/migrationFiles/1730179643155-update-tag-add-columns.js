module.exports = {
  up: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'tag') THEN
            -- Perform the table alterations here
            IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'tag' AND column_name = 'sort_order') THEN
                ALTER TABLE "tag" ADD COLUMN sort_order INTEGER;
            END IF;
            IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'tag' AND column_name = 'total_notes') THEN
                ALTER TABLE "tag" ADD COLUMN total_notes INTEGER DEFAULT 0;
            END IF;
        END IF;
    END $$;
  `,
  down: `
    DO $$
    BEGIN
        -- Check if the table exists
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'tag') THEN
            -- Revert the table alterations here
            IF EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'tag' AND column_name = 'sort_order') THEN
                ALTER TABLE "tag" DROP COLUMN sort_order;  
            END IF;
            IF EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'tag' AND column_name = 'total_notes') THEN
                ALTER TABLE "tag" DROP COLUMN total_notes;  
            END IF;
        END IF;
    END $$;
  `,
};
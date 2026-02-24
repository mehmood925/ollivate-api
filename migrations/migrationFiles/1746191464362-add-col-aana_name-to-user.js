module.exports = {
    up: `
        DO $$
        BEGIN
            -- Check if the table exists
            IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
                -- Add columns
                ALTER TABLE "user"
                ADD COLUMN IF NOT EXISTS aana_name VARCHAR(255) null;
    
            END IF;
        END $$;
      `,
    down: `
        DO $$
        BEGIN
            IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
                ALTER TABLE "user"
                DROP COLUMN IF EXISTS aana_name;
            END IF;
  
        END $$;
      `,
  };
  
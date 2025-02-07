module.exports = {
    up: `
        DO $$
        BEGIN
            -- Check if the table exists
            IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
                -- Create ENUM type if it doesn't exist
                IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'subscription_platform') THEN
                    CREATE TYPE subscription_platform AS ENUM ('ios', 'android', 'web');
                END IF;
                
                -- Perform the table alterations here
                ALTER TABLE "user"
                ADD COLUMN IF NOT EXISTS ios_transaction_id VARCHAR(100) DEFAULT NULL,
                ADD COLUMN IF NOT EXISTS subscription_buying_platform subscription_platform DEFAULT NULL;
            END IF;
        END $$;
    `,
    down: `
        DO $$
        BEGIN
            -- Check if the table exists
            IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user') THEN
                -- Perform the table alterations here
                ALTER TABLE "user"
                DROP COLUMN IF EXISTS ios_transaction_id,
                DROP COLUMN IF EXISTS subscription_buying_platform;
            END IF;
            
            -- Drop ENUM type only if no other columns use it
            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE udt_name = 'subscription_platform') THEN
                DROP TYPE IF EXISTS subscription_platform;
            END IF;
        END $$;
    `,
};
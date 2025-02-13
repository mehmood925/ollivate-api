module.exports = {
    up: `
        DO $$
        BEGIN
            IF EXISTS (SELECT * FROM information_schema.tables where table_name = 'user_subscription') THEN 
                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription' AND column_name = 'ios_original_transaction_id') THEN
                    ALTER TABLE user_subscription ADD COLUMN ios_original_transaction_id VARCHAR(255);
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription' AND column_name = 'ios_transaction_id') THEN
                    ALTER TABLE user_subscription ADD COLUMN ios_transaction_id VARCHAR(255);
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription' AND column_name = 'ios_bundle_id') THEN
                    ALTER TABLE user_subscription ADD COLUMN ios_bundle_id VARCHAR(255);
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription' AND column_name = 'expired_date') THEN
                    ALTER TABLE user_subscription ADD COLUMN expired_date TIMESTAMP;
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription' AND column_name = 'ios_web_order_line_item_id') THEN
                    ALTER TABLE user_subscription ADD COLUMN ios_web_order_line_item_id varchar(255);
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription' AND column_name = 'auto_renew') THEN
                    ALTER TABLE user_subscription ADD COLUMN auto_renew BOOLEAN default TRUE;
                END IF;

               
            END IF;

            IF EXISTS (SELECT * FROM information_schema.tables where table_name = 'user_subscription_history') THEN 
                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription_history' AND column_name = 'ios_original_transaction_id') THEN
                    ALTER TABLE user_subscription_history ADD COLUMN ios_original_transaction_id VARCHAR(255);
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription_history' AND column_name = 'ios_transaction_id') THEN
                    ALTER TABLE user_subscription_history ADD COLUMN ios_transaction_id VARCHAR(255);
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription_history' AND column_name = 'ios_bundle_id') THEN
                    ALTER TABLE user_subscription_history ADD COLUMN ios_bundle_id VARCHAR(255);
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription_history' AND column_name = 'expired_date') THEN
                    ALTER TABLE user_subscription_history ADD COLUMN expired_date TIMESTAMP;
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription_history' AND column_name = 'ios_web_order_line_item_id') THEN
                    ALTER TABLE user_subscription_history ADD COLUMN ios_web_order_line_item_id varchar(255);
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription_history' AND column_name = 'auto_renew') THEN
                    ALTER TABLE user_subscription_history ADD COLUMN auto_renew BOOLEAN default TRUE;
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription_history' AND column_name = 'move_at') THEN
                    ALTER TABLE user_subscription_history ADD COLUMN move_at TIMESTAMP;
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_subscription_history' AND column_name = 'reason') THEN
                    ALTER TABLE user_subscription_history ADD COLUMN reason TEXT;
                END IF;

            END IF;

            IF EXISTS (SELECT * FROM information_schema.tables where table_name = 'user_payment' ) THEN 
                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_payment' AND column_name = 'ios_original_transaction_id') THEN
                    ALTER TABLE user_payment ADD COLUMN ios_original_transaction_id VARCHAR(255);
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_payment' AND column_name = 'ios_transaction_id') THEN
                    ALTER TABLE user_payment ADD COLUMN ios_transaction_id VARCHAR(255);
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_payment' AND column_name = 'ios_bundle_id') THEN
                    ALTER TABLE user_payment ADD COLUMN ios_bundle_id VARCHAR(255);
                END IF;

                IF NOT EXISTS (SELECT * FROM information_schema.columns where table_name = 'user_payment' AND column_name = 'ios_web_order_line_item_id') THEN
                    ALTER TABLE user_payment ADD COLUMN ios_web_order_line_item_id varchar(255);
                END IF;

                
            END IF;

            -- Check if the user table exists and add an index to ios_transaction_id if it does not exist
            IF EXISTS (SELECT * FROM information_schema.tables WHERE table_name = 'user') THEN 
                IF NOT EXISTS (
                    SELECT * FROM pg_indexes WHERE tablename = 'user' AND indexname = 'idx_ios_transaction_id'
                ) THEN
                    CREATE INDEX idx_ios_transaction_id ON "user" (ios_transaction_id);
                END IF;
            END IF;

            -- check if subscription table exists and add an index to ios_subs_id if it does not exits
            IF EXISTS (SELECT * FROM information_schema.tables WHERE table_name = 'subscription') THEN 
                IF NOT EXISTS (SELECT * FROM pg_indexes WHERE tablename = 'subscription' AND indexname = 'idx_ios_sub_id') THEN 
                    CREATE INDEX idx_ios_sub_id ON "subscription" (ios_subs_id);
                END IF;
            END IF;

            -- Create indexes on user_subscription_history table
            IF EXISTS (SELECT * FROM information_schema.tables WHERE table_name = 'user_subscription_history') THEN
                IF NOT EXISTS (SELECT * FROM pg_indexes WHERE tablename = 'user_subscription_history' AND indexname = 'idx_user_subscription_history_ios_transaction_id') THEN
                    CREATE INDEX idx_user_subscription_history_ios_transaction_id ON user_subscription_history (ios_transaction_id);
                END IF;
                
                IF NOT EXISTS (SELECT * FROM pg_indexes WHERE tablename = 'user_subscription_history' AND indexname = 'idx_user_subscription_history_ios_web_order_line_item_id') THEN
                    CREATE INDEX idx_user_subscription_history_ios_web_order_line_item_id ON user_subscription_history (ios_web_order_line_item_id);
                END IF;

                IF NOT EXISTS (SELECT * FROM pg_indexes WHERE tablename = 'user_subscription_history' AND indexname = 'idx_user_subscription_history_ios_original_transaction_id') THEN
                    CREATE INDEX idx_user_subscription_history_ios_original_transaction_id ON user_subscription_history (ios_original_transaction_id);
                END IF;
            END IF;

            -- Create indexes on user_subscription table
            IF EXISTS (SELECT * FROM information_schema.tables WHERE table_name = 'user_subscription') THEN
                IF NOT EXISTS (SELECT * FROM pg_indexes WHERE tablename = 'user_subscription' AND indexname = 'idx_user_subscription_ios_transaction_id') THEN
                    CREATE INDEX idx_user_subscription_ios_transaction_id ON user_subscription (ios_transaction_id);
                END IF;
                
                IF NOT EXISTS (SELECT * FROM pg_indexes WHERE tablename = 'user_subscription' AND indexname = 'idx_user_subscription_ios_web_order_line_item_id') THEN
                    CREATE INDEX idx_user_subscription_ios_web_order_line_item_id ON user_subscription (ios_web_order_line_item_id);
                END IF;

                IF NOT EXISTS (SELECT * FROM pg_indexes WHERE tablename = 'user_subscription' AND indexname = 'idx_user_subscription_ios_original_transaction_id') THEN
                    CREATE INDEX idx_user_subscription_ios_original_transaction_id ON user_subscription (ios_original_transaction_id);
                END IF;
            END IF;

            -- Create indexes on user_payment table
            IF EXISTS (SELECT * FROM information_schema.tables WHERE table_name = 'user_payment') THEN
                IF NOT EXISTS (SELECT * FROM pg_indexes WHERE tablename = 'user_payment' AND indexname = 'idx_user_payment_ios_transaction_id') THEN
                    CREATE INDEX idx_user_payment_ios_transaction_id ON user_payment (ios_transaction_id);
                END IF;
                
                IF NOT EXISTS (SELECT * FROM pg_indexes WHERE tablename = 'user_payment' AND indexname = 'idx_user_payment_ios_web_order_line_item_id') THEN
                    CREATE INDEX idx_user_payment_ios_web_order_line_item_id ON user_payment (ios_web_order_line_item_id);
                END IF;

                IF NOT EXISTS (SELECT * FROM pg_indexes WHERE tablename = 'user_payment' AND indexname = 'idx_user_payment_ios_original_transaction_id') THEN
                    CREATE INDEX idx_user_payment_ios_original_transaction_id ON user_payment (ios_original_transaction_id);
                END IF;
            END IF;

        END $$;
    `,
    down: `
        DO $$
        BEGIN
            -- Drop columns from user_payment
            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_payment') THEN 
                ALTER TABLE user_payment 
                    DROP COLUMN IF EXISTS ios_original_transaction_id, 
                    DROP COLUMN IF EXISTS ios_transaction_id,
                    DROP COLUMN IF EXISTS ios_bundle_id,
                    DROP COLUMN IF EXISTS ios_web_order_line_item_id;
            END IF;
            
            -- Drop columns from user_subscription_history
            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_subscription_history') THEN 
                ALTER TABLE user_subscription_history
                    DROP COLUMN IF EXISTS ios_original_transaction_id, 
                    DROP COLUMN IF EXISTS ios_transaction_id,
                    DROP COLUMN IF EXISTS ios_bundle_id,
                    DROP COLUMN IF EXISTS ios_web_order_line_item_id,
                    DROP COLUMN IF EXISTS expired_date,
                    DROP COLUMN IF EXISTS auto_renew;
                    DROP COLUMN IF EXISTS move_at;
                    DROP COLUMN IF EXISTS reason;
            END IF;

            -- Drop columns from user_subscription
            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_subscription') THEN 
                ALTER TABLE user_subscription
                    DROP COLUMN IF EXISTS ios_original_transaction_id, 
                    DROP COLUMN IF EXISTS ios_transaction_id,
                    DROP COLUMN IF EXISTS ios_bundle_id,
                    DROP COLUMN IF EXISTS ios_web_order_line_item_id,
                    DROP COLUMN IF EXISTS expired_date,
                    DROP COLUMN IF EXISTS auto_renew;
                    
            END IF;

            -- Drop idx_ios_transaction_id index if it exists
            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user') THEN 
                IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'user' AND indexname = 'idx_ios_transaction_id') THEN
                    EXECUTE 'DROP INDEX idx_ios_transaction_id';
                END IF;
            END IF;

            -- Drop idx_ios_subs_id index if it exists
            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subscription') THEN 
                IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'subscription' AND indexname = 'idx_ios_subs_id') THEN
                    EXECUTE 'DROP INDEX idx_ios_subs_id';
                END IF;
            END IF;

            -- Drop indexes from user_subscription_history
            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_subscription_history') THEN
                IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'user_subscription_history' AND indexname = 'idx_user_subscription_history_ios_transaction_id') THEN
                    EXECUTE 'DROP INDEX idx_user_subscription_history_ios_transaction_id';
                END IF;
                
                IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'user_subscription_history' AND indexname = 'idx_user_subscription_history_ios_web_order_line_item_id') THEN
                    EXECUTE 'DROP INDEX idx_user_subscription_history_ios_web_order_line_item_id';
                END IF;

                IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'user_subscription_history' AND indexname = 'idx_user_subscription_history_ios_original_transaction_id') THEN
                    EXECUTE 'DROP INDEX idx_user_subscription_history_ios_original_transaction_id';
                END IF;
            END IF;

            -- Drop indexes from user_subscription
            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_subscription') THEN
                IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'user_subscription' AND indexname = 'idx_user_subscription_ios_transaction_id') THEN
                    EXECUTE 'DROP INDEX idx_user_subscription_ios_transaction_id';
                END IF;
                
                IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'user_subscription' AND indexname = 'idx_user_subscription_ios_web_order_line_item_id') THEN
                    EXECUTE 'DROP INDEX idx_user_subscription_ios_web_order_line_item_id';
                END IF;

                IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'user_subscription' AND indexname = 'idx_user_subscription_ios_original_transaction_id') THEN
                    EXECUTE 'DROP INDEX idx_user_subscription_ios_original_transaction_id';
                END IF;
            END IF;

            -- Drop indexes from user_payment
            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_payment') THEN
                IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'user_payment' AND indexname = 'idx_user_payment_ios_transaction_id') THEN
                    EXECUTE 'DROP INDEX idx_user_payment_ios_transaction_id';
                END IF;
                
                IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'user_payment' AND indexname = 'idx_user_payment_ios_web_order_line_item_id') THEN
                    EXECUTE 'DROP INDEX idx_user_payment_ios_web_order_line_item_id';
                END IF;

                IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'user_payment' AND indexname = 'idx_user_payment_ios_original_transaction_id') THEN
                    EXECUTE 'DROP INDEX idx_user_payment_ios_original_transaction_id';
                END IF;
            END IF;

        END $$;
    `
}


module.exports = {
    up: `
        CREATE TABLE IF NOT EXISTS "permission" (
            "id" SERIAL PRIMARY KEY,
            "title" VARCHAR(255) NOT NULL,
            "api_endpoint" VARCHAR(255) NOT NULL,
            "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
            "updated_at" TIMESTAMP,
            "created_by" INTEGER, 
            "updated_by" INTEGER,
            CONSTRAINT "check_updated_by" CHECK(
                ("updated_at" IS NULL AND "updated_by" IS NULL) OR
                ("updated_at" IS NOT NULL AND "updated_by" IS NOT NULL) 
            ),
            CONSTRAINT "fk_permission_created_by" FOREIGN KEY ("created_by") REFERENCES "user"("id"),
            CONSTRAINT "fk_permission_updated_by" FOREIGN KEY ("updated_by") REFERENCES "user"("id")
        );

        CREATE TABLE IF NOT EXISTS "role" (
            "id" SERIAL PRIMARY KEY, 
            "title" VARCHAR(255) NOT NULL,
            "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
            "updated_at" TIMESTAMP,
            "created_by" INTEGER, 
            "updated_by" INTEGER,
            CONSTRAINT "check_updated_by" CHECK(
                ("updated_at" IS NULL AND "updated_by" IS NULL) OR
                ("updated_at" IS NOT NULL AND "updated_by" IS NOT NULL) 
            ),
            CONSTRAINT "fk_role_created_by" FOREIGN KEY ("created_by") REFERENCES "user"("id"),
            CONSTRAINT "fk_role_updated_by" FOREIGN KEY ("updated_by") REFERENCES "user"("id")
        );

        CREATE TABLE IF NOT EXISTS "role_permission" (
            "id" SERIAL PRIMARY KEY, 
            "role_id" INTEGER NOT NULL, 
            "permission_id" INTEGER NOT NULL, 
            "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
            "updated_at" TIMESTAMP,
            "created_by" INTEGER, 
            "updated_by" INTEGER,
            CONSTRAINT "check_updated_by" CHECK(
                ("updated_at" IS NULL AND "updated_by" IS NULL) OR
                ("updated_at" IS NOT NULL AND "updated_by" IS NOT NULL) 
            ),
            CONSTRAINT "fk_role_permission_created_by" FOREIGN KEY ("created_by") REFERENCES "user"("id"),
            CONSTRAINT "fk_role_permission_updated_by" FOREIGN KEY ("updated_by") REFERENCES "user"("id"),
            CONSTRAINT "fk_role_permission_role_id" FOREIGN KEY ("role_id") REFERENCES "role"("id"),
            CONSTRAINT "fk_role_permission_permission_id" FOREIGN KEY ("permission_id") REFERENCES "permission"("id")
        );

        CREATE TABLE IF NOT EXISTS "subscription_permission" (
            "id" SERIAL PRIMARY KEY, 
            "subs_id" INTEGER NOT NULL, 
            "permission_id" INTEGER NOT NULL, 
            "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
            "updated_at" TIMESTAMP,
            "created_by" INTEGER, 
            "updated_by" INTEGER,
            CONSTRAINT "check_updated_by" CHECK(
                ("updated_at" IS NULL AND "updated_by" IS NULL) OR
                ("updated_at" IS NOT NULL AND "updated_by" IS NOT NULL) 
            ),
            CONSTRAINT "fk_subs_permission_created_by" FOREIGN KEY ("created_by") REFERENCES "user"("id"),
            CONSTRAINT "fk_subs_permission_updated_by" FOREIGN KEY ("updated_by") REFERENCES "user"("id"),
            CONSTRAINT "fk_subs_permission_subs_id" FOREIGN KEY ("subs_id") REFERENCES "subscription"("id"),
            CONSTRAINT "fk_subs_permission_permission_id" FOREIGN KEY ("permission_id") REFERENCES "permission"("id")
        );

        DO $$
        BEGIN
            -- Check if the table exists  
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.table_constraints 
                WHERE table_name = 'permission' AND constraint_name = 'unique_permission_title_endpoint'
            ) THEN 
                ALTER TABLE "permission" 
                ADD CONSTRAINT unique_permission_title_endpoint UNIQUE (title, api_endpoint);
            END IF;
            
            IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                WHERE table_name = 'role' AND constraint_name = 'unique_role_title'
                ) THEN 
                    -- Perform the table alterations here  
                    ALTER TABLE "role" 
                    ADD CONSTRAINT unique_role_title UNIQUE (title);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                WHERE table_name = 'role_permission' AND constraint_name = 'unique_role_permission' 
                ) THEN 
                    ALTER TABLE "role_permission" 
                    ADD CONSTRAINT unique_role_permission UNIQUE (role_id, permission_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_name = 'role_permission' AND column_name = 'allowed'
                ) THEN 
                    ALTER TABLE "role_permission" 
                    ADD COLUMN allowed BOOLEAN DEFAULT FALSE ;
            END IF;

            IF EXISTS (
                SELECT 1 
                FROM information_schema.columns 
                WHERE table_name = 'subscription_permission' AND column_name = 'subs_id'
            ) THEN
                ALTER TABLE "subscription_permission" 
                RENAME COLUMN subs_id TO subscription_id;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                WHERE table_name = 'subscription_permission' AND constraint_name = 'unique_subscription_permission' 
                ) THEN 
                    ALTER TABLE "subscription_permission" 
                    ADD CONSTRAINT unique_subscription_permission UNIQUE (subscription_id, permission_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_name = 'subscription_permission' AND column_name = 'allowed'
                ) THEN 
                    ALTER TABLE "subscription_permission" 
                    ADD COLUMN allowed BOOLEAN DEFAULT FALSE ;
            END IF;

            -- Check if the 'user' table exists
            IF EXISTS (
                SELECT 1 FROM information_schema.tables WHERE table_name = 'user'
            ) THEN
        
                -- Check if 'role_id' column exists; if not, add it
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name = 'user' AND column_name = 'role_id'
                ) THEN
                    EXECUTE 'ALTER TABLE "user" ADD COLUMN role_id INTEGER ';
                END IF;
        
                -- Check if 'subscription_id' column exists; if not, add it
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name = 'user' AND column_name = 'subscription_id'
                ) THEN
                    EXECUTE 'ALTER TABLE "user" ADD COLUMN subscription_id INTEGER';
                END IF;
        
                -- Check if foreign key for 'role_id' exists; if not, add it
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints 
                    WHERE table_name = 'user' AND constraint_name = 'fk_user_role_id'
                ) THEN
                    EXECUTE 'ALTER TABLE "user" ADD CONSTRAINT fk_user_role_id FOREIGN KEY (role_id) REFERENCES "role"(id)';
                END IF;
        
                -- Check if foreign key for 'subscription_id' exists; if not, add it
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints 
                    WHERE table_name = 'user' AND constraint_name = 'fk_user_subscription_id'
                ) THEN
                    EXECUTE 'ALTER TABLE "user" ADD CONSTRAINT fk_user_subscription_id FOREIGN KEY (subscription_id) REFERENCES "subscription"(id)';
                END IF;
        
            END IF;
        END $$; 
    `,
    down: `
        ALTER TABLE "user" DROP CONSTRAINT IF EXISTS "fk_user_role_id";
        ALTER TABLE "user" DROP CONSTRAINT IF EXISTS "fk_user_subscription_id";
        DROP TABLE IF EXISTS "subscription_permission";
        DROP TABLE IF EXISTS "role_permission";
        DROP TABLE IF EXISTS "role";
        DROP TABLE IF EXISTS "permission";
    `
}
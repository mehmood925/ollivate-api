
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
        END $$; 
    `,
    down: `
        DROP TABLE IF EXISTS "subscription_permission";
        DROP TABLE IF EXISTS "role_permission";
        DROP TABLE IF EXISTS "role";
        DROP TABLE IF EXISTS "permission";
    `
}
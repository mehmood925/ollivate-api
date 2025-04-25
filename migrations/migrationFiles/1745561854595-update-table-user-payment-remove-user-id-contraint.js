module.exports = {
    up: `
      DO $$
      BEGIN
          IF EXISTS (
              SELECT 1 
              FROM information_schema.columns 
              WHERE table_name = 'user_subscription' 
                AND column_name = 'user_id'
          ) AND EXISTS (
              SELECT 1 
              FROM information_schema.table_constraints tc
              JOIN information_schema.key_column_usage kcu 
                ON tc.constraint_name = kcu.constraint_name
              WHERE tc.constraint_type = 'FOREIGN KEY'
                AND tc.table_name = 'user_subscription'
                AND kcu.column_name = 'user_id'
                AND tc.constraint_name = 'user_subscription_user_id_fkey'
          ) THEN
              ALTER TABLE "user_subscription" DROP CONSTRAINT "user_subscription_user_id_fkey";
              ALTER TABLE "user_subscription" ALTER COLUMN "user_id" DROP NOT NULL;
          END IF;
      END $$;
    `,
  
    down: ``
  };
  
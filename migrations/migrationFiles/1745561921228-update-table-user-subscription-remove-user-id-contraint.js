module.exports = {
    up: `
      DO $$
      BEGIN
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'user_payment' AND column_name = 'user_id'
          ) AND EXISTS (
              SELECT 1 
              FROM information_schema.table_constraints tc
              JOIN information_schema.key_column_usage kcu 
                ON tc.constraint_name = kcu.constraint_name
              WHERE tc.table_name = 'user_payment'
                AND kcu.column_name = 'user_id'
                AND tc.constraint_type = 'FOREIGN KEY'
                AND tc.constraint_name = 'user_payment_user_id_fkey'
          ) THEN
              ALTER TABLE "user_payment" DROP CONSTRAINT "user_payment_user_id_fkey";
              ALTER TABLE "user_payment" ALTER COLUMN "user_id" DROP NOT NULL;
          END IF;
      END $$;
    `,
  
    down: ``
};
  
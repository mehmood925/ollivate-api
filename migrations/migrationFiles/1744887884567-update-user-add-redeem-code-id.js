module.exports = {
  up: `
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'user'
      ) THEN
        ALTER TABLE "user"
        ADD COLUMN IF NOT EXISTS "redeem_code_id" INT,
        ADD CONSTRAINT fk_redeem_code
          FOREIGN KEY ("redeem_code_id") 
          REFERENCES "redeem_code"("id") 
          ON DELETE SET NULL;
      END IF;
    END$$;
  `,

  down: `
    ALTER TABLE "user"
    DROP CONSTRAINT IF EXISTS fk_redeem_code,
    DROP COLUMN IF EXISTS "redeem_code_id";
  `
};
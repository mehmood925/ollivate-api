module.exports = {
  up: `
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_enum e ON t.oid = e.enumtypid
        WHERE t.typname = 'free_trial_status_enum' AND e.enumlabel = 'not_applicable'
      ) THEN
        ALTER TYPE free_trial_status_enum ADD VALUE 'not_applicable';
      END IF;
    END $$;
  `,
  down: `
   
  `,
}; 
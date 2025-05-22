module.exports = {
  up: `
    -- Add 'pending' to the enum type if it doesn't already exist
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 
        FROM pg_enum 
        WHERE enumlabel = 'pending' 
        AND enumtypid = (
          SELECT oid 
          FROM pg_type 
          WHERE typname = 'aana_evaluation_form_status_enum'
        )
      ) THEN
        ALTER TYPE aana_evaluation_form_status_enum ADD VALUE 'pending';
      END IF;
    END $$;
  `,
  down: ``
};

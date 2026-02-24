module.exports = {

    up: `
    
    DO $$
    BEGIN
      -- Create enum type if not exists
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'aana_evaluation_form_status_enum') THEN
        CREATE TYPE aana_evaluation_form_status_enum AS ENUM ('success', 'failed');
      END IF;
    END$$;

    -- Add aana_evaluation_form_response column if it doesn't exist
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='crna_user_tag' AND column_name='aana_evaluation_form_response'
      ) THEN
        ALTER TABLE "crna_user_tag" ADD COLUMN aana_evaluation_form_response JSONB;
      END IF;
    END$$;

    -- Add aana_evaluation_form_status column if it doesn't exist
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='crna_user_tag' AND column_name='aana_evaluation_form_status'
      ) THEN
        ALTER TABLE "crna_user_tag" ADD COLUMN aana_evaluation_form_status aana_evaluation_form_status_enum DEFAULT NULL;
      END IF;
    END$$;

    -- add evaluation_form_submission_payload column if it doesn't exist
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='crna_user_tag' AND column_name='evaluation_form_payload'
      ) THEN
        ALTER TABLE "crna_user_tag" ADD COLUMN evaluation_form_payload JSON DEFAULT NULL;
      END IF;
    END$$;
    
    `,

    down: `ALTER TABLE "crna_user_tag" 
        DROP COLUMN aana_evaluation_form_response,
        DROP COLUMN aana_evaluation_form_status;

        DROP TYPE IF EXISTS aana_evaluation_form_status_enum;
    `
}
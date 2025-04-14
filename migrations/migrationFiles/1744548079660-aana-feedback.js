module.exports = {

    up: `
    
    DO $$
    BEGIN
      -- Create enum type if not exists
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'aana_feedback_status_enum') THEN
        CREATE TYPE aana_feedback_status_enum AS ENUM ('success', 'failed');
      END IF;
    END$$;

    -- Add aana_feedback_response column if it doesn't exist
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='crna_user_tag' AND column_name='aana_feedback_response'
      ) THEN
        ALTER TABLE "crna_user_tag" ADD COLUMN aana_feedback_response JSONB;
      END IF;
    END$$;

    -- Add aana_feedback_status column if it doesn't exist
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='crna_user_tag' AND column_name='aana_feedback_status'
      ) THEN
        ALTER TABLE "crna_user_tag" ADD COLUMN aana_feedback_status aana_feedback_status_enum DEFAULT NULL;
      END IF;
    END$$;
    
    `,

    down: `ALTER TABLE "crna_user_tag" 
        DROP COLUMN aana_feedback_response,
        DROP COLUMN aana_feedback_status;

        DROP TYPE IF EXISTS aana_feedback_status_enum;
    `
}
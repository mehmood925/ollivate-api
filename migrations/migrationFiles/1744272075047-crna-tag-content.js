module.exports = {

    up: `

    -- Add content column if it doesn't exist
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='crna_tag' AND column_name='content'
      ) THEN
        ALTER TABLE "crna_tag" ADD COLUMN content JSONB;
      END IF;
    END$$;

    `,

    down: `ALTER TABLE "crna_tag" 
        DROP COLUMN content;
    `
}
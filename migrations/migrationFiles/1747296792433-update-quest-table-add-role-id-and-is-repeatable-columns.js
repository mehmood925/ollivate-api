const { CONSTANTS } = require('../../src/constant/constant');

module.exports = {
    up: `
      DO $$
      DECLARE
        default_role_id INTEGER;
      BEGIN
          -- Get default role id from role table (example: role with title 'default')
          SELECT id INTO default_role_id FROM role WHERE title = '${CONSTANTS.ROLE_SRNA}' LIMIT 1;
  
          -- Add column if it doesn't exist
          IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'quest' AND column_name = 'role_id'
          ) THEN
              ALTER TABLE quest ADD COLUMN role_id INTEGER REFERENCES role(id) ON DELETE SET NULL;
          END IF;
  
          -- Set default role_id for existing records
          IF default_role_id IS NOT NULL THEN
              UPDATE quest SET role_id = default_role_id WHERE role_id IS NULL;
          END IF;
  
          -- Add is_repeatable column
          IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'quest' AND column_name = 'is_repeatable'
          ) THEN
              ALTER TABLE quest ADD COLUMN is_repeatable BOOLEAN DEFAULT TRUE;
          END IF;
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'quest' AND column_name = 'role_id'
          ) THEN
              ALTER TABLE quest DROP COLUMN role_id;
          END IF;
  
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'quest' AND column_name = 'is_repeatable'
          ) THEN
              ALTER TABLE quest DROP COLUMN is_repeatable;
          END IF;
      END $$;
    `,
};
  
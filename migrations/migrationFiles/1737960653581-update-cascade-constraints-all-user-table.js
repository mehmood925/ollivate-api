module.exports = {
    up: `
      DO $$
      DECLARE
          tbl_name TEXT;
          foreign_key_name TEXT;
          use_second_convention BOOLEAN := FALSE;  -- Switch to TRUE for the second convention
      BEGIN
          -- Define the list of tables to process
          FOR tbl_name IN
              SELECT unnest(ARRAY[
                  'user_token',
                  'user_tag',
                  'user_subscription_history',
                  'user_subscription',
                  'user_response',
                  'user_questions_backlog',
                  'user_question_timeline',
                  'user_quest_history',
                  'user_quest',
                  'user_payment_method',
                  'user_payment',
                  'reward_log'
              ])
          LOOP
              -- Choose foreign key name convention
              IF use_second_convention THEN
                  foreign_key_name := 'fk_' || tbl_name || '_user_id';  -- Second convention
              ELSE
                  foreign_key_name := tbl_name || '_user_id_fkey';  -- First convention
              END IF;
  
              -- Check if the table exists and then add the constraint
              IF EXISTS (
                  SELECT 1 
                  FROM information_schema.tables 
                  WHERE table_name = tbl_name
              ) THEN
                  IF NOT EXISTS (
                      SELECT 1
                      FROM information_schema.table_constraints
                      WHERE constraint_name = foreign_key_name
                  ) THEN
                      EXECUTE format(
                          'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;',
                          tbl_name,
                          foreign_key_name
                      );
                  END IF;
              END IF;
          END LOOP;
      END $$;
    `,
    
    down: `
      DO $$
      DECLARE
          tbl_name TEXT;
          foreign_key_name TEXT;
          use_second_convention BOOLEAN := FALSE;  -- Switch to TRUE for the second convention
      BEGIN
          -- Define the list of tables to process
          FOR tbl_name IN
              SELECT unnest(ARRAY[
                  'user_token',
                  'user_tag',
                  'user_subscription_history',
                  'user_subscription',
                  'user_response',
                  'user_questions_backlog',
                  'user_question_timeline',
                  'user_quest_history',
                  'user_quest',
                  'user_payment_method',
                  'user_payment',
                  'reward_log'
              ])
          LOOP
              -- Choose foreign key name convention
              IF use_second_convention THEN
                  foreign_key_name := 'fk_' || tbl_name || '_user_id';  -- Second convention
              ELSE
                  foreign_key_name := tbl_name || '_user_id_fkey';  -- First convention
              END IF;
  
              -- Check if the table exists and then drop the constraint
              IF EXISTS (
                  SELECT 1 
                  FROM information_schema.tables 
                  WHERE table_name = tbl_name
              ) THEN
                  IF EXISTS (
                      SELECT 1
                      FROM information_schema.table_constraints
                      WHERE constraint_name = foreign_key_name
                  ) THEN
                      EXECUTE format(
                          'ALTER TABLE %I DROP CONSTRAINT %I;',
                          tbl_name,
                          foreign_key_name
                      );
                  END IF;
              END IF;
          END LOOP;
      END $$;
    `
  };
  
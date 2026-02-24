module.exports = {
    up: `
      DO $$
      DECLARE
          tbl_name TEXT;
          foreign_key_name TEXT;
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
              -- Attempt to find an existing foreign key constraint
              SELECT constraint_name INTO foreign_key_name
              FROM information_schema.table_constraints
              WHERE table_name = tbl_name
              AND constraint_type = 'FOREIGN KEY'
              AND (constraint_name LIKE 'fkey_' || tbl_name || '_user_id' OR
                   constraint_name LIKE tbl_name || '_user_id'  || '_fkey');

              -- If a foreign key exists, modify it to add ON DELETE CASCADE
              IF foreign_key_name IS NOT NULL THEN
                  EXECUTE format(
                      'ALTER TABLE %I DROP CONSTRAINT %I;',
                      tbl_name,
                      foreign_key_name
                  );
                  EXECUTE format(
                      'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;',
                      tbl_name,
                      foreign_key_name
                  );
              ELSE
                  -- If no foreign key exists, create a new one
                  foreign_key_name := 'fkey_' || tbl_name || '_user_id';
                  EXECUTE format(
                      'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;',
                      tbl_name,
                      foreign_key_name
                  );
              END IF;
          END LOOP;
      END $$;
    `,

    down: `
      DO $$
      DECLARE
          tbl_name TEXT;
          foreign_key_name TEXT;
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
              -- Attempt to find an existing foreign key constraint
              SELECT constraint_name INTO foreign_key_name
              FROM information_schema.table_constraints
              WHERE table_name = tbl_name
              AND constraint_type = 'FOREIGN KEY'
              AND (constraint_name LIKE 'fkey_' || tbl_name || '_user_id' OR
                   constraint_name LIKE tbl_name || '_user_id'  || '_fkey');

              -- If the foreign key exists, drop it
              IF foreign_key_name IS NOT NULL THEN
                  EXECUTE format(
                      'ALTER TABLE %I DROP CONSTRAINT %I;',
                      tbl_name,
                      foreign_key_name
                  );
              END IF;
          END LOOP;
      END $$;
    `
};

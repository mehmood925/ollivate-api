module.exports = {
    up: `
      -- Alter the user_quest table
      ALTER TABLE IF EXISTS user_quest
      ADD COLUMN IF NOT EXISTS next_quest_id INTEGER DEFAULT NULL,
      ADD COLUMN IF NOT EXISTS next_stage_id INTEGER DEFAULT NULL,
      ADD COLUMN IF NOT EXISTS next_assigned_on BIGINT DEFAULT NULL,
      ADD COLUMN IF NOT EXISTS next_expired_on BIGINT DEFAULT NULL,
      ADD COLUMN IF NOT EXISTS user_id INTEGER;
  
      -- Create an index on user_id in user_quest
      CREATE INDEX IF NOT EXISTS idx_user_id ON user_quest (user_id);
  
      -- Create the user_quest_history table
      CREATE TABLE IF NOT EXISTS user_quest_history (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        quest_id INTEGER NOT NULL,
        stage_id INTEGER NOT NULL,
        assigned_on BIGINT NOT NULL,
        expired_on BIGINT NOT NULL,
        progress INTEGER NOT NULL DEFAULT 0,
        completed BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_user_history_user_id FOREIGN KEY (user_id) REFERENCES "user"(id),
        CONSTRAINT fk_user_history_quest_id FOREIGN KEY (quest_id) REFERENCES quest(id),
        CONSTRAINT fk_user_history_stage_id FOREIGN KEY (stage_id) REFERENCES quest_stage(id)
      );
  
      -- Create indexes on the user_quest_history table
      CREATE INDEX IF NOT EXISTS idx_user_id ON user_quest_history (user_id);
      CREATE INDEX IF NOT EXISTS idx_created_at ON user_quest_history (created_at);
  
    `,
    down: `
      -- Rollback changes to the user_quest table
      ALTER TABLE IF EXISTS user_quest 
      DROP COLUMN IF EXISTS next_quest_id,
      DROP COLUMN IF EXISTS next_stage_id,
      DROP COLUMN IF EXISTS next_assigned_on,
      DROP COLUMN IF EXISTS next_expired_on,
      DROP COLUMN IF EXISTS user_id;
  
      -- Drop the user_quest_history table
      DROP TABLE IF EXISTS user_quest_history;
    `,
  };
  
module.exports = {
    up: `
    CREATE TABLE IF NOT EXISTS user_map_progress (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL UNIQUE REFERENCES "user"(id),
      user_map_progress JSONB NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
    );
    `,
  
    down: `
      DROP TABLE IF EXISTS user_map_progress;
    `
  };
  
module.exports = {
  up: `
    CREATE TABLE IF NOT EXISTS temp_files (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      file_name VARCHAR(255) NOT NULL,
      image_type VARCHAR(50),
      mime_type VARCHAR(50) NOT NULL,
      buffer BYTEA NOT NULL
    );
  `,
  down: `
    DROP TABLE IF EXISTS temp_files;
  `,
};
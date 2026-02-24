const { Client } = require('pg');
const { TagService } = require('../../service/tag'); // Update this path
require('dotenv').config();

const client = new Client({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASS,
  port: 5432,
  ssl: {
    rejectUnauthorized: false, // for self-signed certs; be careful in production
  },
});

(async () => {
  try {
    await client.connect();

    const res = await client.query('SELECT id FROM "user" where role_id = 2');
    const users = res.rows;

    for (const user of users) {
      const userId = user.id;

      try {
        const hierarchy = await TagService.listMapscreenHierarchy({ userId });
        await client.query(
            `INSERT INTO user_map_progress (user_id, user_map_progress, created_at, updated_at)
             VALUES ($1, $2, NOW(), NOW())
             ON CONFLICT (user_id) DO UPDATE 
             SET user_map_progress = EXCLUDED.user_map_progress, updated_at = NOW()`,
            [userId, JSON.stringify(hierarchy)]
          );
        console.log(`Saved progress for user ${userId}`);
      } catch (err) {
        console.error(`Failed for user ${userId}:`, err.message);
      }
    }

  } catch (err) {
    console.error('Database connection failed:', err.stack);
  } finally {
    await client.end();
    console.log('Seeding complete.');
  }
})();

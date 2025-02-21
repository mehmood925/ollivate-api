const pool = require('../utils/database');

class StreakHistoryDal {
    static async create(params) {
        const keys = Object.keys(params).map((key) => `"${key}"`);
        const values = Object.values(params);
        const placeholders = keys.map((_, index) => `$${index + 1}`);
        const query =
            'INSERT INTO "streak_history" (' +
                keys.join(', ') +
            ') VALUES (' +
                placeholders.join(', ') +
            ') RETURNING *;';
        const response = await pool.query(query, values);
        return response.rows[0];
    }

    static async getAllByFilter(filters, pagination=null) {
        const qParams = [];
        let whereClause = '1=1';
        Object.entries(filters).forEach(([key, val], indx) => {
            whereClause += ` AND ${key} = $${indx + 1}`;
            qParams.push(val);
        });

        let query = `SELECT * FROM "streak_history" WHERE ${whereClause} ORDER BY created_at DESC`;
        if(pagination?.skip) query += ` OFFSET ${pagination.skip}`
        if(pagination?.limit) query += ` LIMIT ${pagination.limit}`
        const result = await pool.query(query, qParams);
        return result.rows;
    }
}

module.exports = { StreakHistoryDal };

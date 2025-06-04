const pool = require('../utils/database');

class CeSubmissionHistoryDal {

    static async create(params) {
        const keys = Object.keys(params).map((key) => `"${key}"`);
        const values = Object.values(params);
        const placeholders = keys.map((_, index) => `$${index + 1}`);
        const query =
            'INSERT INTO "ce_submission_history" (' +
            keys.join(', ') +
            ') VALUES (' +
            placeholders.join(', ') +
            ') RETURNING *;';
        const response = await pool.query(query, values);
        return response.rows[0];
    }

    static async getByIndexes(params) {
        const { index = {}, cols = ['*'] } = params;
        const keys = Object.keys(index);
        if (keys.length === 0) return null;

        let idx = 1;
        const conditions = [];
        const values = [];

        for (const key of keys) {
            const value = index[key];

            if (Array.isArray(value)) {
                const placeholders = value.map(() => `$${idx++}`);
                conditions.push(`"${key}" IN (${placeholders.join(', ')})`);
                values.push(...value);
            } else {
                conditions.push(`"${key}" = $${idx++}`);
                values.push(value);
            }
        }

        const conditionStr = conditions.join(' AND ');
        const colStr = cols.join(', ');
        const query = `SELECT ${colStr} FROM "ce_submission_history" WHERE ${conditionStr}`;
        const result = await pool.query(query, values);

        if (result.rows.length === 0) return null;
        return result.rows;
    }

}

module.exports = { CeSubmissionHistoryDal };
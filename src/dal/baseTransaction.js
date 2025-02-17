const pool = require('../utils/database');


class BaseTransactionDal {
    static async beginTransaction() {
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            return client;
        } catch (err) {
            client.release();
            throw err;
        }
    }

    static async commitTransaction(client) {
        try {
            await client.query("COMMIT");
        } catch (err) {
            throw err; // Ensure the error is propagated
        } finally {
            if (client) client.release();
        }
    }

    static async rollbackTransaction(client) {
        try {
            await client.query("ROLLBACK");
        } catch (err) {
            throw err; // Ensure the error is propagated
        } finally {
            if (client) client.release();
        }
    }
}

module.exports = {BaseTransactionDal}

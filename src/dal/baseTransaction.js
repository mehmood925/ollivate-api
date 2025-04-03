const pool = require('../utils/database');


class BaseTransactionDal {
    static async beginTransaction() {
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            return client;
        } catch (err) {
            throw err;
        }
    }

    static async commitTransaction(client) {
        try {
            await client.query("COMMIT");
        } catch (err) {
            throw err;
        } 
    }

    static async rollbackTransaction(client) {
        try {
            await client.query("ROLLBACK");
        } catch (err) {
            throw err;
        }
    }
}

module.exports = {BaseTransactionDal}

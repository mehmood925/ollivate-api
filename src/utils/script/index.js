require('dotenv').config();
const { Pool } = require('pg');

const { applyRoleIdAndSubscriptionId } = require('./assignRoleSubscription')

const executeScript = async () => {
    const client = new Pool({
        dialect: 'postgres',
        host: process.env.DB_HOST,
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        port: 5432,
        ssl: {
            rejectUnauthorized: false, // for self-signed certs; be careful in production
        },
    });
    
    await applyRoleIdAndSubscriptionId({client})
}

executeScript()
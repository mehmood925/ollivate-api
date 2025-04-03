
const subsPermissions = require('../src/data/text/subscriptionPermission.json');
const { logger } = require('../src/utils/logger');
const insertMultipleSubsPermission = async (client) => {
    try {
        const values = subsPermissions.map(subsPermission => {
            let subquery = '('
            const keys = Object.keys(subsPermission)
            subquery += keys.map(key => `'${subsPermission[key]}'`).join(',')
            subquery+= ')'
            return subquery
        })
        values.join(',');
        const query = `INSERT INTO "subscription_permission" (id, subscription_id, permission_id, allowed) 
        VALUES ${values} 
        ON CONFLICT (subscription_id, permission_id) 
        DO UPDATE SET allowed = EXCLUDED.allowed
        WHERE subscription_permission.allowed IS DISTINCT FROM EXCLUDED.allowed
        RETURNING *`;

        const response = await client.query(query)
        return response.rows
    } catch (error) {
        // Throw the error to propagate it to the calling function
        throw new Error(`insertMultipleSubsPermission Error: ${error.message}`);
    }
}

const seedSubsPermission = async (params) => {
    try {
        const { client } = params;
        await insertMultipleSubsPermission(client)
    } catch (error) {
        logger.info('====> ERROR SUBS PERMISSION SEEDER');
        logger.error(error.message);
    }
}

module.exports = { seedSubsPermission }
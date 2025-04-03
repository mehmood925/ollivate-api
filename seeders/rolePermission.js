
const rolePermissions = require('../src/data/text/rolePermission.json');
const { logger } = require('../src/utils/logger');
const insertMultipleRolePermission = async (client) => {
    try {
        const values = rolePermissions.map(rolePermission => {
            let subquery = '('
            const keys = Object.keys(rolePermission)
            subquery += keys.map(key => `'${rolePermission[key]}'`).join(',')
            subquery+= ')'
            return subquery
        })
        values.join(',');
        const query = `INSERT INTO "role_permission" (id, role_id, permission_id, allowed) 
        VALUES ${values} 
        ON CONFLICT (role_id, permission_id) 
        DO UPDATE SET allowed = EXCLUDED.allowed
        WHERE role_permission.allowed IS DISTINCT FROM EXCLUDED.allowed
        RETURNING *`;

        const response = await client.query(query)
        return response.rows
    } catch (error) {
        // Throw the error to propagate it to the calling function
        throw new Error(`insertMultipleRolePermission Error: ${error.message}`);
    }
}

const seedRolePermission = async (params) => {
    try {
        const { client } = params;
        await insertMultipleRolePermission(client)
    } catch (error) {
        logger.info('====> ERROR ROLE PERMISSION SEEDER');
        logger.error(error.message);
    }
}

module.exports = { seedRolePermission }
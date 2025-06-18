const permissions = require('../src/data/text/permissions.json');
const { logger } = require('../src/utils/logger');

const insertMultiplePermissionRows = async (client) => {
    try {
        const values = permissions.map(permissionObj => {
            let subquery = '(';
            const keys = Object.keys(permissionObj)
            subquery += keys.map(key => `'${permissionObj[key]}'`).join(',')
            subquery+= ')'
            return subquery
        })
        const valuesString = values.join(',')
        
        const query = `INSERT INTO "permission" (id, title, api_endpoint) 
        VALUES ${valuesString} 
        ON CONFLICT (id) DO NOTHING  
        RETURNING *`;

        const response = await client.query(query)
        return response.rows
    } catch (error) {
        throw new Error('Error in insertMultiplePermissionRows => ' + error?.message)
    }
}

const seedPermission = async (params) => {
    try {
        const { client } = params;
        await insertMultiplePermissionRows(client)
    } catch (error) {
        logger.info('====> ERROR PERMISSION SEEDER');
        logger.error(error.message);
    }
}

module.exports = {seedPermission}
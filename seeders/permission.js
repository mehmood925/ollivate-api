
const permissions = require('../src/data/text/permissions.json');
const insertMultiplePermissionRows = async (client) => {
    try {
        const values = permissions.map(permissionObj => {
            let subquery = '(';
            const keys = Object.keys(permissionObj)
            subquery += keys.map(key => `'${permissionObj[key]}'`).join(',')
            subquery+= ')'
            return subquery
        })
        values.join(',')
        
        const query = `INSERT INTO "permission" (title, api_endpoint ) 
        VALUES ${values} 
        ON CONFLICT (title, api_endpoint) DO NOTHING  
        RETURNING *`;

        const response = await client.query(query)
        return response.rows
    } catch (error) {
        return error
    }
}

const seedPermission = async (params) => {
    try {
        const { client } = params;
        await insertMultiplePermissionRows(client)
    } catch (error) {
        logger.info('====> ERROR PEMRISSION SEEDER');
        logger.error(error.message);
        console.log(error)
    }
}


module.exports = {seedPermission}
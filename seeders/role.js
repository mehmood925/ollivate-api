
const role = require('../src/data/text/role.json');
const insertMultipleRoleRows = async (client) => {
    try {
        const values = role.map(roleObj => {
            let subquery = '(';
            const keys = Object.keys(roleObj)
            subquery += keys.map(key => `'${roleObj[key]}'`).join(',')
            subquery+= ')'
            return subquery
        })
        values.join(',')
        
        const query = `INSERT INTO "role" (title) 
        VALUES ${values} 
        ON CONFLICT (title) DO NOTHING  
        RETURNING *`;

        const response = await client.query(query)
        return response.rows
    } catch (error) {
        return error
    }
}

const seedRole = async (params) => {
    try {
        const { client } = params;
        await insertMultipleRoleRows(client)
    } catch (error) {
        logger.info('====> ERROR ROLE SEEDER');
        logger.error(error.message);
        console.log(error)
    }
}


module.exports = {seedRole}
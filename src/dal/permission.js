const { DateTime } = require('luxon');
const errorMessages = require('../constant/error-messages');
const pool = require('../utils/database');
const CustomError = require('../utils/error');

class PermissionDal {
    static async create(params, userId=1) {
        params['created_by'] = userId
        const keys = Object.keys(params).map((key) => `"${key}"`)
        const values = Object.values(params)
        console.log(values)
        const placeholders = keys.map((_, index) => `$${index+1}`)
        const query = 'INSERT INTO "permission" ( ' +
        keys.join(',') +
        ') VALUES ( ' + placeholders.join(',') + 
        ' ) RETURNING * ' ;
        console.log(query)
        const response = await pool.query(query, values);
        return response.rows[0];
    }

    static async getByIndex(index, value) {
        const query = `SELECT * FROM "permission" where ${index} = $1`
        const response = await pool.query(query, [value])
        return response.rows[0];
    }

    // get permissions with/witout pagination and with/without title, endpoint
    static async getPermission(params) {
        let query =  `SELECT * FROM "permission" 
        WHERE 
        ($1::TEXT IS NULL OR title ILIKE $1) AND 
        ($2::TEXT IS NULL OR api_endpoint ILIKE $2) 
        ORDER BY id 
        `;
        
        if(params?.limit) {
            query = query + ` LIMIT $3 `
        }
        if(params?.offset) {
            query = query + ` OFFSET $4 `
        }
        const values = [
            params?.title ? `%${params.title}%` : null,
            params?.api_endpoint ? `%${params.api_endpoint}%` : null,
            params?.limit ? Number(params?.limit): null,
            params?.offset ? Number(params?.offset) : null
        ].filter((_, index) => {
            return index < 2 || (index === 2 && params?.limit) || (index === 3 && params?.offset);
        });
        const response = await pool.query(query, values)
        return response.rows
    }

    static async updatePermission(id, array, userId = 1) {
        try {
            let subquery = array.map((obj) => {
                if(typeof(obj.value) !== 'string') {
                    return `"${obj.column}" = ${obj.value}`
                } else {
                    return `"${obj.column}" = '${obj.value}'`
                }
                
            }).join(',')
            if(!subquery) {
                throw CustomError(errorMessages.PERMISSION_NO_COLUMN_TOUPDATE)
            }
            subquery += `, "updated_at" = '${DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss.SSS')}',`
            subquery += `"updated_by" = ${userId}`
            console.log(subquery)
            const query = `UPDATE Permission SET ${subquery}  WHERE id = ${id} RETURNING *`
            console.log(query)
            console.log('line 69')
            const response = await pool.query(query)   
            console.log(response)     
            return response.rows
        } catch (error) {
            console.log(error)
        }
    }


}

module.exports = { PermissionDal }
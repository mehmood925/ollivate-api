const { DateTime } = require('luxon');
const errorMessages = require('../constant/error-messages');
const pool = require('../utils/database');
const CustomError = require('../utils/error');

class RoleDal {
    static async create(params, userId=1) {
        params['created_by'] = userId
        const keys = Object.keys(params).map((key) => `"${key}"`)
        const values = Object.values(params)
        const placeholders = keys.map((_, index) => `$${index+1}`)
        const query = 'INSERT INTO "role" ( ' +
        keys.join(',') +
        ') VALUES ( ' + placeholders.join(',') + 
        ' ) RETURNING * ' ;
        const response = await pool.query(query, values);
        return response.rows[0];
    }

    static async getByIndex(index, value) {
        const query = `SELECT * FROM "role" where ${index} = $1`
        const response = await pool.query(query, [value])
        return response.rows[0];
    }

    // get role with/witout pagination and with/without title
    static async getRole(params) {
        let query =  `SELECT * FROM "role" 
        WHERE 
        ($1::TEXT IS NULL OR title ILIKE $1)  
        ORDER BY id 
        `;
        
        if(params?.limit) {
            query = query + ` LIMIT $2 `
        }
        if(params?.offset) {
            query = query + ` OFFSET $3 `
        }
        const values = [
            params?.title ? `%${params.title}%` : null,
            params?.limit ? Number(params?.limit): null,
            params?.offset ? Number(params?.offset) : null
        ].filter((_, index) => {
            return index < 1 || (index === 1 && params?.limit) || (index === 2 && params?.offset);
        });
        const response = await pool.query(query, values)
        return response.rows
    }

    static async updateRole(id, array, userId = 1) {
        try {
            let subquery = array.map((obj) => {
                if(typeof(obj.value) !== 'string') {
                    return `"${obj.column}" = ${obj.value}`
                } else {
                    return `"${obj.column}" = '${obj.value}'`
                }
                
            }).join(',')
            if(!subquery) {
                throw CustomError(errorMessages.ROLE_NO_COLUMN_TOUPDATE)
            }
            subquery += `, "updated_at" = '${DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss.SSS')}',`
            subquery += `"updated_by" = ${userId}`
            const query = `UPDATE "role" SET ${subquery}  WHERE id = ${id} RETURNING *`
            const response = await pool.query(query)     
            return response.rows
        } catch (error) {
            console.log(error)
        }
    }

    static async deleteRole(id) {
        const query = `DELETE FROM "role" where id = $1`
        await pool.query(query, [id])
        return true
    }
}

module.exports = { RoleDal }
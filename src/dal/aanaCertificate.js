const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const errorMessages = require('../constant/error-messages');

class AanaCertificateDal {
 
    static async create(data) {
        if (!data || typeof data !== 'object') throw new CustomError(errorMessages.INVALID_DATA_PROVIDED);
        
        const columns = Object.keys(data);
        const columnNames = columns.map(col => `"${col}"`).join(", ");
        const valuePlaceholders = columns.map((_, idx) => `$${idx + 1}`).join(", ");
        const values = Object.values(data);
        
        const insertQuery = `
            INSERT INTO "aana_certificate" (${columnNames})
            VALUES (${valuePlaceholders})
            RETURNING *;
        `;
        
        const result = await pool.query(insertQuery, values);
        return result.rows[0];  // return the inserted row
    }
        

    static async bulkInsert(dataArray) {
        if (!Array.isArray(dataArray) || dataArray.length === 0) throw new CustomError(errorMessages.DATA_ARRAY_EMPTY_OR_INVALID_DATA);

        const columns = Object.keys(dataArray[0]);
        const columnNames = columns.map(col => `"${col}"`).join(", ");

        // Build values string and parameters
        const valuePlaceholders = [];
        const values = []; 
        dataArray.forEach((row, rowIndex) => {
            const rowPlaceholders = columns.map((_, colIndex) => {
            const paramIndex = rowIndex * columns.length + colIndex + 1;
            return `$${paramIndex}`;
            });
            valuePlaceholders.push(`(${rowPlaceholders.join(", ")})`);
            values.push(...columns.map(col => row[col]));
        });

        const insertQuery = `
            INSERT INTO "aana_certificate" (${columnNames})
            VALUES ${valuePlaceholders.join(", ")};
        `;

        const result = await pool.query(insertQuery, values);
        return result;
    }
    

    static async getByIndex(index, value) {
    const query = `SELECT * FROM "aana_certificate" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    return result.rows[0];
    }

    static async deleteByIndex(index, value) {
    const result = await pool.query(
        `DELETE FROM "aana_certificate" WHERE "${index}" = $1 RETURNING *`,
        [value],
    );
    if (result.rows.length === 0) {
        throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
    }

    static async updateByIndex(index, updateData) {
        const columns = Object.keys(updateData);
        const setClause = columns
          .map((col, idx) => `"${col}" = $${idx + 1}`)
          .join(", ");
      
        const values = Object.values(updateData);
        values.push(index);  // Add index as last param for WHERE clause
      
        const updateQuery = `
          UPDATE "aana_certificate"
          SET ${setClause}
          WHERE "${index}" = $${columns.length + 1}
          RETURNING *;
        `;
      
        const result = await pool.query(updateQuery, values);
        return result.rows[0];  // return updated row or undefined if not found
    }

    static async getByFilter(params) {
        const { filter={}, cols=['*'] } = params;
        const keys = Object.keys(filter);
        if (keys.length === 0) return null;
      
        const conditions = keys.map((key, idx) => `"${key}" = $${idx + 1}`).join(' AND ');
        const values = Object.values(filter);
      
        const query = `SELECT ${cols} FROM "aana_certificate" WHERE ${conditions}`;
        const result = await pool.query(query, values);
        return result.rows;
    }
}

module.exports = { AanaCertificateDal };

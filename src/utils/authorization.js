const pool = require('./database');

const userPermByRoleSubscription = async (roleId, subscriptionId) => {
    try {
        const query = `
            SELECT DISTINCT p.id, p.title 
            FROM permission p
            LEFT JOIN role_permission rp ON p.id = rp.permission_id 
            LEFT JOIN subscription_permission sp ON p.id = sp.permission_id 
            WHERE 
            (CAST($1 AS INTEGER) IS NOT NULL AND rp.role_id = CAST($1 AS INTEGER) AND rp.allowed = TRUE)
            AND 
            (CAST($2 AS INTEGER) IS NULL OR (sp.subscription_id = CAST($2 AS INTEGER) AND sp.allowed = TRUE));
        `;
        const response = await pool.query(query, [roleId, subscriptionId])
        return response.rows
    } catch (error) {
        throw new Error('error in get user permissions' + error?.message)
    }
}

const getUserRoleAndSubscription = async (userId) => {
    try {
        const query = `
            SELECT u.id , u.subscription_id, u.role_id FROM 
            "user" u where u.id = $1
        `
        const response = await pool.query(query, [userId])
        if(response.rows.length > 0) {
            return response.rows[0]
        }
       return false
    } catch (error) {
        throw new Error('error in getUserRoleAndSubscription ' + error?.message)
    }
}

const getUserPermissions = async (userId) => {
   try {
    const user = await getUserRoleAndSubscription(userId)
    if(user) {
        const permissions = await userPermByRoleSubscription(user?.role_id, user?.subscription_id)
        const permissionStr = permissions.map(obj => obj.title)
        return permissionStr
    }
    return []
   } catch (error) {
     throw new Error('error in getting user permissions ' + error?.message)
   }
}

module.exports = { getUserPermissions }
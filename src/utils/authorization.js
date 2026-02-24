const { CONSTANTS } = require('../constant/constant');
const errorMessages = require('../constant/error-messages');
const { getTableName } = require('./common');
const pool = require('./database');
const CustomError = require('./error');

const userPermByRoleSubscription = async (roleId, subscriptionId, roleType) => {
    try {
        const qParams = [roleId];
        let query = `
            SELECT DISTINCT p.id, p.title, p.api_endpoint
            FROM permission p
            LEFT JOIN role_permission rp ON p.id = rp.permission_id 
            LEFT JOIN subscription_permission sp ON p.id = sp.permission_id 
            WHERE 
            (CAST($1 AS INTEGER) IS NOT NULL AND rp.role_id = CAST($1 AS INTEGER) AND rp.allowed = TRUE)
        `;

        if(roleType === CONSTANTS.ROLE_SRNA){
            query += `AND 
                (CAST($2 AS INTEGER) IS NULL OR (sp.subscription_id = CAST($2 AS INTEGER) AND sp.allowed = TRUE));
            `
            qParams.push(subscriptionId);
        }

        const response = await pool.query(query, qParams)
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

const getUserPermissions = async (userId, field='title') => {
   try {
       const user = await getUserRoleAndSubscription(userId)
       const role = await getUserRole(user?.role_id)
    if(user) {
        const permissions = await userPermByRoleSubscription(user?.role_id, user?.subscription_id, role?.title)
        const permissionStr = permissions.map(obj => obj[field])
        return permissionStr
    }
    return []
   } catch (error) {
     throw new Error('error in getting user permissions ' + error?.message)
   }
}

const getUserById = async (userId) => {
    try {
        const query = `
            SELECT * FROM 
            "user" u where u.id = $1
        `
        const response = await pool.query(query, [userId])
        if(response.rows.length > 0) {
            return response.rows[0]
        }
       return false
    } catch (error) {
        throw new Error('error in getUserById ' + error?.message)
    }
}

const getUserNotesCount = async(userId, role=CONSTANTS.SRNA) => {
    try {
        const table = getTableName("user_note", role)
        const query = `SELECT COUNT(*) FROM ${table} WHERE user_id=$1`;
        const result = await pool.query(query, [userId]);
    
        return result.rows[0].count;
    } catch (error) {
        throw new Error('error in getUserNotesCount ' + error?.message)
    }
}

const getUserStarCount = async(userId,role=CONSTANTS.SRNA) => {
    try {
        const table = getTableName("user_starred", role)
        const query = `SELECT COUNT(*) FROM ${table} WHERE user_id=$1`;
        const result = await pool.query(query, [userId]);
    
        return result.rows[0].count;
    } catch (error) {
        throw new Error('error in getUserStarCount ' + error?.message)
    }
}


const getUserNotesRemainingCount = async (userId) => {
    try {
        // for the time being we can utilise is Premium flag but for future we need to 
        // add subscription attributes and we need to check user subscription id and 
        // either that attribute is allowed and what is its value
        const freeUserNotesLimit = CONSTANTS.FREE_USER_NOTES_LIMIT
        const user = await getUserById(userId)
        if(!user) throw new Error(errorMessages.USER_NOT_FOUND)
        // handle free user notes limit
        if(!user.is_premium && user?.free_trial_status !== CONSTANTS?.ACTIVE) {
            const count = await getUserNotesCount(userId)
            const remainingNotesCount = freeUserNotesLimit - count
            return Math.max(remainingNotesCount, 0); 
        } 
        //for infinity
        return -1
        
    } catch (error) {
        throw new Error('error in getting user notes based on his subscription model ' + error?.message)
    }
}

const getUserStarRemainingCount = async (userId) => {
    try {
        // for the time being we can utilise is Premium flag but for future we need to 
        // add subscription attributes and we need to check user subscription id and 
        // either that attribute is allowed and what is its value
        const freeUserStarLimit = CONSTANTS.FREE_USER_STARRED_LIMIT
        const user = await getUserById(userId)
        if(!user) throw new Error(errorMessages.USER_NOT_FOUND)
        // handle free user notes limit
        if(!user.is_premium && user?.free_trial_status !== CONSTANTS?.ACTIVE) {
            const count = await getUserStarCount(userId)
            const remainingStarCount = freeUserStarLimit - count
            return Math.max(remainingStarCount, 0); 
        } 
        //for infinity
        return -1
        
    } catch (error) {
        throw new Error('error in getting user star based on his subscription model ' + error?.message)
    }
}

const getUnclaimedQuestsCount = async(user) => {
    try {
       const { UserService } = require('../service/user');
       const quests = await UserService.activeQuests(user);
       return quests.reduce((acc, item) => {
        // if(item.is_complete && !item.reward_claimed) ++acc;
        if(!item.reward_claimed) ++acc;
        return acc;
       }, 0)
    } catch (error) {
        throw new Error('error in getUserStarCount ' + error?.message)
    }
}

const getUserRole = async(roleId)  => {
    const query = `SELECT title FROM "role" WHERE id='${roleId}'`;
    const response = await pool.query(query);
    if(!response.rows.length){
        throw new CustomError(errorMessages.INVALID_ROLE_CHOSEN)
    }
    return response.rows.pop();
}

const fetchRoles = async(client) => {
    const query = `SELECT id, title FROM "role"`;
    const response = await client.query(query);
    const roleMap = response.rows.reduce((acc, role) => {
      acc[role.title] = role.id;
      return acc;
    }, {});
    return roleMap;
}

const fetchRecord = async(params) => {
    const { table, filter, client, columns=['id'], singleRecord=true } = params;
    let qParams = [];
    let whereClauses = `1=1`;
      
    Object.keys(filter).map((col, indx) => whereClauses +=` AND ${col} = $${indx + 1}`)
    if(Object.values(filter).length) qParams = [...Object.values(filter)]
  
    const query = `SELECT ${columns} FROM ${table} WHERE ${whereClauses}`;
    const response = await client.query(query, qParams);
    return singleRecord ? response.rows[0] : response.rows;
}

module.exports = { 
    getUserPermissions, 
    getUserNotesRemainingCount, 
    getUserStarRemainingCount, 
    getUserNotesCount, 
    getUserStarCount, 
    getUnclaimedQuestsCount,
    getUserRole,
    fetchRoles,
    fetchRecord
}

const applyRoleIdAndSubscriptionId = async (params) => {
    try {
        const { client } = params
        const query = `UPDATE "user" 
            SET 
                role_id = CASE 
                    WHEN role = 'admin' THEN 1 
                    WHEN role = 'user' THEN 2 
                    ELSE role_id 
                END,
                subscription_id = CASE 
                    WHEN role = 'user' THEN 1
                    ELSE subscription_id 
                END
            WHERE role IN ('admin', 'user')
        `
        const response = await client.query(query)
        return response.rows

    } catch (error) {
        console.log('error in applyRoleIdAndSubscriptionId')
        console.log(error)
    }
}

module.exports = {applyRoleIdAndSubscriptionId}


const { CONSTANTS } = require("../constant/constant");
const db = require('../utils/database');
async function checkAndExpireTrial(user) {
    // if trial_end_date is not present, then return
    if (!user?.trial_end_date) return
    
    const now = new Date();
    const trialEnd = new Date(user.trial_end_date);

    if (user.free_trial_status === CONSTANTS.ACTIVE && trialEnd < now) {
        // Update in DB
        await db.query(`
            UPDATE "user"
            SET free_trial_status = '${CONSTANTS.EXPIRED}',
                heart = CASE WHEN is_premium = false THEN 0 ELSE heart END
            WHERE id = $1
        `, [user.id]);
    }
    return user;
}

module.exports = {checkAndExpireTrial}
const { CrnaUserQuestDal } = require("../../../dal");
const { logger } = require("../../../utils/logger");

async function processCeSubmissionQuest(params) {
    const { userId, ceCredits = 0, data, ceSubmissionHistroy } = params;

    if (!ceCredits) return false;

    try {
        const { userActiveQuest, actionValue } = data;
        if (!userActiveQuest?.id || !userActiveQuest?.assigned_on) return false;

        const userActiveQuestId = userActiveQuest.id;
        const assignedOn = userActiveQuest.assigned_on;
        
        // Filter CEs earned after quest was assigned
        const newCeSubmissions = ceSubmissionHistroy.filter(
            (submission) =>
                submission.user_id === userId &&
                submission.awarded_at >= assignedOn
        );
        const newCeTotal = newCeSubmissions.reduce(
            (sum, submission) => sum + submission.ce_credits,
            0
        );
        const totalRequired = (actionValue * (actionValue + 1)) / 2;
        
        const progress = Math.min((newCeTotal / actionValue) * 100, 100);
        const isComplete = progress >= 100 && ceCredits >= totalRequired;

        const updateData = [
            { column: "progress", value: progress },
            { column: "is_complete", value: isComplete },
        ];

        // If completed, also update expiry with 1 day to let user claim the xp
        if (isComplete) {
            const expiresOn = Date.now() +  86400 * 1000;
            updateData.push({ column: "expires_on", value: expiresOn });
        }

        await CrnaUserQuestDal.updateById(userActiveQuestId, updateData);
        return true;
    } catch (error) {
        logger.error(`[CE Submission Error] userId: ${userId}`);
        logger.error(error);
        return false;
    }
}


module.exports = processCeSubmissionQuest;
const { updateCrnaQuestStatus } = require("../../../utils/crnaQuestAlgorithm");
const { logger } = require("../../../utils/logger");

async function processCeSubmissionQuest(params) {
    const { userId, ceCredits = 1, data } = params;
    const CE_REPETITION_SIZE = 15;

    if (!ceCredits) return false;

    try {
        const { userActiveQuest, actionValue } = data;
        const currentProgress = userActiveQuest?.progress ?? 0;
        const userActiveQuestId = userActiveQuest?.id;

        // Calculate relativeCEs within the current repetition 
        let relativeCEs = ceCredits % CE_REPETITION_SIZE;
        if (relativeCEs === 0) relativeCEs = CE_REPETITION_SIZE;

        const questProgress = Math.min(
            (relativeCEs / actionValue) * 100,
            100
        );

        if (questProgress === currentProgress) return false;
        await updateCrnaQuestStatus({ questProgress, userActiveQuestId });
        console.log({questProgress});
        console.log({currentProgress});
        console.log({relativeCEs});
        console.log({actionValue});
        
        return true;
    } catch (error) {
        logger.error(`[CE Submission Error] userId: ${userId}`);
        logger.error(error);
        return false;
    }
}


module.exports = processCeSubmissionQuest;
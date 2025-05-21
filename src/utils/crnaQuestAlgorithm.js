const { CONSTANTS } = require('../constant/constant');
const {
    UserTagDal,
    CrnaUserQuestDal,
    QuestDal,
    TagDal,
    QuestStageDal,
    StageValueDal,
    UserResponseDal,
    UserQuestionTimelineDal,
} = require('../dal');
const { logger } = require('./logger');

async function processCrnaDailyQuests(params) {
    try {
        await flawlessVitory({ userId: params.userId });
        await processCeSubmissionQuest({ userId: params.userId })
    } catch (error) {
        logger.error(`Daily Quest Process Error against user ${params.userId}`);
        logger.error(error.message);
    }
}

async function flawlessVitory(params) {
    try {
        const { userId } = params;
        let response = await fetchQuestData({
            userId,
            questTitle: CONSTANTS.QUESTS.FLAWLESS_VICTORY,
        });
        if (!response) return false;
        const { userActiveQuest, actionValue } = response;
        logger.info(`PROCESSING CRNA DAILY QUEST:============== Flawless Victory userId: ${userId}, currentProgress: ${userActiveQuest.progress}`)

        let startLimit = new Date(userActiveQuest.assigned_on * 1);
        let userProgress = await UserTagDal.findFlawlessResponse({
            userId,
            startLimit,
            userType: CONSTANTS.CRNA
        });
        logger.info(`PROCESSING CRNA DAILY QUEST:============== Flawless Victory userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}`)
        if (!userProgress) return false;

        let questProgress = (userProgress / actionValue) * 100;
        logger.info(`PROCESSING CRNA DAILY QUEST:============== Flawless Victory userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, questProgress: ${questProgress}`)

        if (questProgress === userActiveQuest.progress) return false;
        updateQuestStatus({
            questProgress,
            userActiveQuestId: userActiveQuest.id,
        });
        logger.info(`PROCESSING CRNA DAILY QUEST:============== Flawless Victory userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, questProgress: ${questProgress}, MARKED QUEST COMPLETED`)

        return true;
    } catch (error) {
        logger.error(`CRNA Flawless Victory Quest Error against user ${userId}`);
        logger.error(error.message);
    }
}

async function processCeSubmissionQuest(params) {
  const { userId, ceCredits = 1 } = params;
  const CE_REPETITION_SIZE = 20;

  if(!ceCredits) return false;

  try {
    const response = await fetchQuestData({
      userId,
      questTitle: CONSTANTS.QUESTS.CE_SUBMISSION,
    });

    if (!response) return false; 

    const { userActiveQuest, actionValue } = response;
    const currentProgress = userActiveQuest?.progress ?? 0;
    const userActiveQuestId = userActiveQuest?.id;

    logger.info(
      ` [CE Submission Quest] userId: ${userId}, currentProgress: ${currentProgress}, actionValue: ${actionValue}`
    );

    // Calculate relativeCEs within the current repetition 
    let relativeCEs = ceCredits % CE_REPETITION_SIZE;
    if (relativeCEs === 0) relativeCEs = CE_REPETITION_SIZE;

    const questProgress = Math.min(
      (relativeCEs / actionValue) * 100,
      100
    );

    if (questProgress === currentProgress) return false;

    logger.info(
      ` [CE Submission Quest Progress] userId: ${userId}, ceCredits: ${ceCredits}, relativeCEs: ${relativeCEs}, questProgress: ${questProgress}%`
    );
    await updateQuestStatus({ questProgress, userActiveQuestId });

    return true;
  } catch (error) {
    logger.error(`[CE Submission Error] userId: ${userId}`);
    logger.error(error);
    return false;
  }
}



async function fetchQuestData(params) {
    const { userId, questTitle } = params;
    try {
        const quest = await CrnaUserQuestDal.getByIndex('title', `${questTitle}`);
        const questId = quest.id;
        const userActiveQuest = await CrnaUserQuestDal.getActiveQuestByQuestId({
            userId,
            questId,
        });

        if (!userActiveQuest) return false;

        const stage = await QuestStageDal.getByIndex(
            'id',
            userActiveQuest.stage_id,
        );
        if (!stage) return false;

        let actionValue = await StageValueDal.getAllByIndex('stage_id', stage.id);
        if (!actionValue) return false;
        if (actionValue.length === 1) actionValue = actionValue[0].value;
        return {
            userActiveQuest: {
                id: userActiveQuest.id,
                progress: userActiveQuest.progress,
                assigned_on: userActiveQuest.assigned_on,
            },
            actionValue,
        };
    } catch (error) {
        logger.error(`Flawless Victory Quest Error against user ${userId}`);
        logger.error(error.message);
    }
}

async function updateQuestStatus(params) {
    let { questProgress, userActiveQuestId } = params;
    let isQuestCompleted = false;
    if (questProgress >= 100) {
        questProgress = 100;
        isQuestCompleted = true;
    }
    await CrnaUserQuestDal.updateById(userActiveQuestId, [
        {
            column: 'progress',
            value: questProgress,
        },
        {
            column: 'is_complete',
            value: isQuestCompleted,
        },
    ]);
}

module.exports = { processCrnaDailyQuests, processCeSubmissionQuest };
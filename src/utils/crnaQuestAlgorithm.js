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
    UserDal,
    CrnaUserQuestionTimelineDal,
    CrnaUserResponseDal,
    CrnaUserTagDal,
    CrnaTagDal,
} = require('../dal');
const { logger } = require('./logger');
const { DateTime } = require('luxon');

async function processCRNADailyQuests (params) {
    try {
        const {userId} = params
        const { role_id: roleId } = await UserDal.getByIndex('id', userId);
        await dailyXPHustler({ userId, roleId, questTitle: 'Daily XP Hustler' });
        await accuracyStreakChallenge({ userId, roleId, questTitle: 'Accuracy Streak Challenge' });
        await consistencyChamp({ userId, roleId, questTitle: 'Consistency Champ' });
        await flawlessVitory({ userId: params.userId ,roleId});
        await diverseKnowledgeExplorer({ userId, roleId, questTitle: 'Diverse Knowledge Explorer' });
    } catch (error) {
        logger.error(`Daily Quest Process Error against user ${params.userId}`);
        logger.error(error.message);
    }
}

async function dailyXPHustler(params) {
  const { userId, roleId, questTitle } = params;

  try {
    let response = await fetchQuestData({
      userId,
      questTitle,
      roleId,
    });
    if (!response) return false;

    const { userActiveQuest, actionValue } = response;

    const assignedFrom = new Date(userActiveQuest.assigned_on * 1);

    const userProgress = await CrnaUserQuestionTimelineDal.getCrnaUserXPCount({
      userId,
      assignedFrom,
    });

    logger.info(
      `XP CHECK: userId: ${userId}, Earned XP: ${userProgress}, Required XP: ${actionValue}`,
    );

    const questProgress = Math.min((userProgress / actionValue) * 100, 100);

    logger.info(
      `QUEST PROGRESS %: userId: ${userId}, questProgress: ${questProgress}`,
    );
    if (questProgress === userActiveQuest.progress) return false;

    updateQuestStatus({
      questProgress,
      userActiveQuestId: userActiveQuest.id,
    });

    logger.info(
      `✅ QUEST COMPLETED: userId: ${userId}, questProgress: ${questProgress}`,
    );
    return true;
  } catch (error) {
    logger.error(`❌ Daily Explorer Quest Error for user ${userId}`);
    logger.error(error.message);
    return false;
  }
}

async function flawlessVitory(params) {
    try {
        const { userId,roleId } = params;
        let response = await fetchQuestData({
            userId,
            questTitle: CONSTANTS.QUESTS.FLAWLESS_VICTORY,
            roleId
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



async function diverseKnowledgeExplorer(params){
  const { userId, roleId, questTitle } = params;
  try{

    let response = await fetchQuestData({
      userId,
      questTitle,
      roleId,
    });
    if (!response) return false;
    const { userActiveQuest, actionValue } = response;
    const requiredLessonCount = actionValue[0].value;
    const requiredTopicCount = actionValue[1].value;
    logger.info(`PROCESSING DAILY QUEST:============== Master of Diversity userId: ${userId}, currentProgress: ${userActiveQuest.progress}, requiredLessonCount: ${requiredLessonCount}, requiredTopicCount: ${requiredTopicCount}`)
    let startLimit = new Date(userActiveQuest.assigned_on * 1);

    let userProgress = await CrnaUserTagDal.findUserCompletedLessonsData({userId, startLimit})
    logger.info(`PROCESSING DAILY QUEST:============== Master of Diversity userId: ${userId}, currentProgress: ${userActiveQuest.progress}, requiredLessonCount: ${requiredLessonCount}, requiredTopicCount: ${requiredTopicCount}, userProgress:${userProgress}`)
    if (!userProgress) return false;

    const userCompletedTopics = await getTopicCountFromLessonsCrna(userProgress);

    const questProgress = calculateProgress(
      requiredTopicCount,
      requiredLessonCount,
      userCompletedTopics,
    );

    logger.info(`PROCESSING DAILY QUEST:============== Master of Diversity userId: ${userId}, currentProgress: ${userActiveQuest.progress}, requiredLessonCount: ${requiredLessonCount}, requiredTopicCount: ${requiredTopicCount}, userProgress:${userProgress}, questProgress:${questProgress}`)

    if (questProgress === userActiveQuest.progress) return false;
    updateQuestStatus({
      questProgress,
      userActiveQuestId: userActiveQuest.id,
    });

  }
  catch (error) {
    logger.error(`Diverse Knowledge Explorer Quest Error against user ${userId}`);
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


 async function consistencyChamp(params) {
    const { userId, roleId, questTitle } = params;
    try {
      let response = await fetchQuestData({
        userId,
        questTitle,
        roleId
      });
      if (!response) return false;
      const { userActiveQuest, actionValue } = response;
      logger.info(`PROCESSING DAILY QUEST:============== Consistency Champ userId: ${userId}, currentProgress: ${userActiveQuest.progress}`)

      let startLimit = DateTime.fromMillis(userActiveQuest.assigned_on * 1).startOf('day');
      const consecutiveDays = [startLimit.toISO()?.split('T')[0]];
      for(let i=1; i < actionValue; i++) {
        const nextDate = startLimit.plus({ days: i }).toISO()?.split('T')[0];
        consecutiveDays.push(nextDate);
      }

      let userProgress = await CrnaUserResponseDal.findUserResponse({
        userId,
        consecutiveDays
      });
      console.log({userProgress})
      logger.info(`PROCESSING DAILY QUEST:============== Consistency Champ userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}`)
      if (!userProgress.length) return false;   

      logger.info(`PROCESSING DAILY QUEST:============== Consistency Champ userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}`)

      let questProgress = (userProgress.length / actionValue) * 100;
      logger.info(`PROCESSING DAILY QUEST:============== Consistency Champ userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, questProgress: ${questProgress}`)

      if (Math.floor(questProgress) === Math.floor(userActiveQuest.progress))
        return false;
      updateQuestStatus({
        questProgress,
        userActiveQuestId: userActiveQuest.id,
      });
      logger.info(`PROCESSING DAILY QUEST:============== Consistency Champ userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, questProgress: ${questProgress}, MARKED QUEST COMPLETED`)

      return true;
    } catch (error) {
      logger.error(`Consistency Champ Quest Error against user ${userId}`);
      logger.error(error.message);
    }
  }

  async function accuracyStreakChallenge(params) {
    const { userId, roleId, questTitle } = params;
    try {
      let response = await fetchQuestData({
        userId,
        questTitle,
        roleId
      });
      if (!response) return false;

      const { userActiveQuest, actionValue } = response;
      logger.info(`PROCESSING DAILY QUEST:============== Accuracy Streak Challenge userId: ${userId}, currentProgress: ${userActiveQuest.progress}`)

      let startLimit = new Date(userActiveQuest.assigned_on * 1);

      let userTimeline = await CrnaUserQuestionTimelineDal.getUserQuestionTimeline({
        userId,
        startLimit,
        recordsLimit: actionValue
      });

      logger.info(`PROCESSING DAILY QUEST:============== Accuracy Streak Challenge userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}`)
      if (!userTimeline) return false;
      let flawlessResponse = userTimeline.filter((response) => response.status === CONSTANTS.CORRECT);
      const userProgress = flawlessResponse.length;

      let questProgress = (userProgress / actionValue) * 100;
      logger.info(`PROCESSING DAILY QUEST:============== Accuracy Streak Challenge userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, questProgress: ${questProgress}`)

      if (questProgress === userActiveQuest.progress) return false;
      updateQuestStatus({
        questProgress,
        userActiveQuestId: userActiveQuest.id,
      });
      logger.info(`PROCESSING DAILY QUEST:============== Accuracy Streak Challenge userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, questProgress: ${questProgress}, MARKED QUEST COMPLETED`)

      return true;
    } catch (error) {
      logger.error(`Accuracy Streak Challenge Quest Error against user ${userId}`);
      logger.error(error.message);
    }
  }




async function fetchQuestData(params) {
    const { userId, questTitle, roleId } = params;
    try {
        const quest = await QuestDal.getByFilter({ filter: { title: questTitle, role_id: roleId } });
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

async function  getTopicCountFromLessonsCrna(params) {
  try {
    let topics = {};
    await Promise.all(
      params.map(async (lesson) => {
        const tagSearchIndex = await CrnaTagDal.getCrnaTagSearchIndex(lesson.tag_id);
        const topicName = [tagSearchIndex.split('-')[2]];
        if (!topics[topicName]) topics[topicName] = 1;
        else topics[topicName] = topics[topicName] + 1;
      }),
    );
    return topics;
  } catch (error) {
    logger.error(error.message);
  }
}

function calculateProgress(
  totalRequiredTopicValue,
  totalRequiredLessonValue,
  lessonsByTopic,
) {
  const lessonsArray = Object.values(lessonsByTopic).sort((a, b) => b - a);

  let totalLessons = 0;

  for (let i = 0; i < totalRequiredTopicValue && i < lessonsArray.length; i++) {
    totalLessons += Math.min(lessonsArray[i], totalRequiredLessonValue);
  }

  const maxPossibleLessons = totalRequiredLessonValue * totalRequiredTopicValue;
  const progress = (totalLessons / maxPossibleLessons) * 100;

  return Math.min(progress, 100);
}

module.exports = { processCRNADailyQuests , processCeSubmissionQuest, updateCrnaQuestStatus: updateQuestStatus };

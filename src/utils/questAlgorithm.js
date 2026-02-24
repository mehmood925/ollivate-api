const { CONSTANTS } = require('../constant/constant');
const {
  UserTagDal,
  UserQuestDal,
  QuestDal,
  TagDal,
  QuestStageDal,
  StageValueDal,
  UserResponseDal,
  UserQuestionTimelineDal,
} = require('../dal');
const { logger } = require('./logger');

async function processDailyQuests(params) {
  try {
    await dailyExplorer({ userId: params.userId });
    await streakMaster({ userId: params.userId });
    await flawlessVitory({ userId: params.userId });
    await focusedLearner({ userId: params.userId });
    await masterOfDiversity({ userId: params.userId });
  } catch (error) {
    logger.error(`Daily Quest Process Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function processDailyQuestsRedo(params) {
  try {
    await streakMaster({ userId: params.userId });
  } catch (error) {
    logger.error(`Daily Quest Process Error against user ${userId}`);
    logger.error(error.message);
  }
}


async function dailyExplorer(params) {
  const { userId } = params;
  try {
    let response = await fetchQuestData({
      userId,
      questTitle: 'Daily Explorer',
    });
    if (!response) return false;
    const { userActiveQuest, actionValue } = response;
    logger.info(`PROCESSING DAILY QUEST:============== Daily Explorer userId: ${userId}, currentProgress: ${userActiveQuest.progress}`)
    let startLimit = new Date(Date.now());
    const userProgress = await UserTagDal.findCurrentDayProgress({
      userId,
      startLimit,
    });
    logger.info(`PROCESSING DAILY QUEST:============== Daily Explorer userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}`)
    if (!userProgress) return false;

    let questProgress = (userProgress / actionValue) * 100;
    logger.info(`PROCESSING DAILY QUEST:============== Daily Explorer userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, questProgress: ${questProgress}`)
    if (questProgress === userActiveQuest.progress) return false;
    updateQuestStatus({
      questProgress,
      userActiveQuestId: userActiveQuest.id,
    });
    logger.info(`PROCESSING DAILY QUEST:============== Daily Explorer userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, questProgress: ${questProgress}, MARKED QUEST COMPLETED`)
    return true;
  } catch (error) {
    logger.error(`Daily Explorer Quest Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function streakMaster(params) {
  const { userId } = params;
  try {
    let response = await fetchQuestData({
      userId,
      questTitle: 'Streak Master',
    });
    if (!response) return false;
    const { userActiveQuest, actionValue } = response;
    logger.info(`PROCESSING DAILY QUEST:============== Streak Master userId: ${userId}, currentProgress: ${userActiveQuest.progress}`)
    
    let startLimit = new Date(userActiveQuest.assigned_on * 1);
    let userProgress = await UserResponseDal.findUserResponse({
      userId,
      startLimit,
    });
    logger.info(`PROCESSING DAILY QUEST:============== Streak Master userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}`)
    if (!userProgress) return false;

    /* Process user response to check the streak whether it is continuous or broken, and what is achieved */
    const userResponseTimes = userProgress.map((response) => {
      response.created_at = new Date(response.created_at).getTime();
      return response.created_at;
    });
    userResponseTimes.sort((a, b) => a - b);

    const streak = checkDates(userResponseTimes);
    logger.info(`PROCESSING DAILY QUEST:============== Streak Master userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, streak: ${streak}`)
    if (!streak) return false;

    let questProgress = (100 / actionValue) * streak;
    logger.info(`PROCESSING DAILY QUEST:============== Streak Master userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, streak: ${streak}, questProgress: ${questProgress}`)
    
    if (Math.floor(questProgress) === Math.floor(userActiveQuest.progress))
      return false;
    updateQuestStatus({
      questProgress,
      userActiveQuestId: userActiveQuest.id,
    });
    logger.info(`PROCESSING DAILY QUEST:============== Streak Master userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, streak: ${streak}, questProgress: ${questProgress}, MARKED QUEST COMPLETED`)
    
    return true;
  } catch (error) {
    logger.error(`Streak Master Quest Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function flawlessVitory(params) {
  try {
    const { userId } = params;
    let response = await fetchQuestData({
      userId,
      questTitle: 'Flawless Victory',
    });
    if (!response) return false;
    const { userActiveQuest, actionValue } = response;
    logger.info(`PROCESSING DAILY QUEST:============== Flawless Victory userId: ${userId}, currentProgress: ${userActiveQuest.progress}`)
    
    let startLimit = new Date(userActiveQuest.assigned_on * 1);
    let userProgress = await UserTagDal.findFlawlessResponse({
      userId,
      startLimit,
      userType: CONSTANTS.SRNA
    });
    logger.info(`PROCESSING DAILY QUEST:============== Flawless Victory userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}`)
    if (!userProgress) return false;

    let questProgress = (userProgress / actionValue) * 100;
    logger.info(`PROCESSING DAILY QUEST:============== Flawless Victory userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, questProgress: ${questProgress}`)
    
    if (questProgress === userActiveQuest.progress) return false;
    updateQuestStatus({
      questProgress,
      userActiveQuestId: userActiveQuest.id,
    });
    logger.info(`PROCESSING DAILY QUEST:============== Flawless Victory userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, current day progress: ${userProgress}, questProgress: ${questProgress}, MARKED QUEST COMPLETED`)

    return true;
  } catch (error) {
    logger.error(`Flawless Victory Quest Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function focusedLearner(params) {
  const { userId } = params;
  try {
    let response = await fetchQuestData({
      userId,
      questTitle: 'Focused Learner',
    });
    if (!response) return false;
    const { userActiveQuest, actionValue } = response;
    logger.info(`PROCESSING DAILY QUEST:============== Focused Learner userId: ${userId}, currentProgress: ${userActiveQuest.progress}`)

    let startLimit = new Date(userActiveQuest.assigned_on * 1);
    let userSpentTime = await UserQuestionTimelineDal.getUserSpentTime({
      userId,
      startLimit,
    });
    logger.info(`PROCESSING DAILY QUEST:============== Focused Learner userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, userSpentTime: ${userSpentTime}`)
    if (!userSpentTime || userSpentTime === 0) return false;
    userSpentTime = userSpentTime / 1000 / 60;
    logger.info(`PROCESSING DAILY QUEST:============== Focused Learner userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, userSpentTime: ${userSpentTime}`)
    let questProgress = (userSpentTime / actionValue) * 100;
    logger.info(`PROCESSING DAILY QUEST:============== Focused Learner userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, userSpentTime: ${userSpentTime}, questProgress" ${questProgress}`)
    if (questProgress === userActiveQuest.progress) return false;
    updateQuestStatus({
      questProgress,
      userActiveQuestId: userActiveQuest.id,
    });
    logger.info(`PROCESSING DAILY QUEST:============== Focused Learner userId: ${userId}, currentProgress: ${userActiveQuest.progress}, actionValue: ${actionValue}, userSpentTime: ${userSpentTime}, questProgress" ${questProgress}, MARKED QUEST COMPLETED`)
    return true;
  } catch (error) {
    logger.error(`Flawless Victory Quest Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function masterOfDiversity(params) {
  const { userId } = params;
  try {
    let response = await fetchQuestData({
      userId,
      questTitle: 'Master of Diversity',
    });
    if (!response) return false;
    const { userActiveQuest, actionValue } = response;
    const requiredLessonCount = actionValue[0].value;
    const requiredTopicCount = actionValue[1].value;
    logger.info(`PROCESSING DAILY QUEST:============== Master of Diversity userId: ${userId}, currentProgress: ${userActiveQuest.progress}, requiredLessonCount: ${requiredLessonCount}, requiredTopicCount: ${requiredTopicCount}`)

    let startLimit = new Date(userActiveQuest.assigned_on * 1);
    let userProgress = await UserTagDal.findUserCompletedLessonsData({
      userId,
      startLimit,
    });
    logger.info(`PROCESSING DAILY QUEST:============== Master of Diversity userId: ${userId}, currentProgress: ${userActiveQuest.progress}, requiredLessonCount: ${requiredLessonCount}, requiredTopicCount: ${requiredTopicCount}, userProgress:${userProgress}`)
    if (!userProgress) return false;

    const userCompletedTopics = await getTopicCountFromLessons(userProgress);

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
    logger.info(`PROCESSING DAILY QUEST:============== Master of Diversity userId: ${userId}, currentProgress: ${userActiveQuest.progress}, requiredLessonCount: ${requiredLessonCount}, requiredTopicCount: ${requiredTopicCount}, userProgress:${userProgress}, questProgress:${questProgress}, MARKED QUEST COMPLETED`)
    return true;
  } catch (error) {
    logger.error(`Master of Diversity Quest Error against user ${userId}`);
    logger.error(error.message);
  }
}

function checkDates(timestamps) {
  if (!timestamps || timestamps.length === 0) return false;

  /* Convert each timestamp into a date while ignoring the time */
  const dates = timestamps.map((ts) => {
    let date = new Date(ts);
    return new Date(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
    );
  });

  dates.sort((a, b) => a - b);
  const earliest = dates[0];
  const latest = dates[dates.length - 1];

  let hasMissingDays = false;
  let currentDate = new Date(earliest);

  while (currentDate < latest) {
    currentDate.setDate(currentDate.getDate() + 1);
    if (!dates.some((date) => date.getTime() === currentDate.getTime())) {
      hasMissingDays = true;
      break;
    }
  }
  if (hasMissingDays) return false;
  const streak = Math.ceil((latest - earliest) / (1000 * 60 * 60 * 24)) + 1;
  return streak;
}

async function fetchQuestData(params) {
  const { userId, questTitle } = params;
  try {
    const quest = await QuestDal.getByIndex('title', `${questTitle}`);
    const questId = quest.id;

    const userActiveQuest = await UserQuestDal.getActiveQuestByQuestId({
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
  await UserQuestDal.updateById(userActiveQuestId, [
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

async function getTopicCountFromLessons(params) {
  try {
    let topics = {};
    await Promise.all(
      params.map(async (lesson) => {
        const tagSearchIndex = await TagDal.getTagSearchIndex(lesson.tag_id);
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

module.exports = { processDailyQuests, processDailyQuestsRedo };

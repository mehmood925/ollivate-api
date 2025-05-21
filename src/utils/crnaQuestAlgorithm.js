const { DateTime } = require('luxon');
const { CONSTANTS } = require('../constant/constant');
const {
    QuestDal,
    QuestStageDal,
    StageValueDal,
    UserDal,
    CrnaUserQuestionTimelineDal,
    CrnaUserResponseDal,
  } = require('../dal');
const { CrnaUserQuestDal } = require('../dal/crnaUserQuest');
const { logger } = require('./logger');
  
  async function processCRNADailyQuests(params) {
      const { userId } = params
    try {
      console.log("Processing CRNA Quests")
        const { role_id: roleId } = await UserDal.getByIndex('id', userId);
        await accuracyStreakChallenge({ userId, roleId, questTitle: 'Accuracy Streak Challenge' });
        await consistencyChamp({ userId, roleId, questTitle: 'Consistency Champ' });
    } catch (error) {
        logger.error(`Daily Quest Process Error against user ${userId}`);
        logger.error(error.message);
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
module.exports = { processCRNADailyQuests };
  
const { CONSTANTS } = require('../constant/constant');
const {
  UserTagDal,
  UserQuestDal,
  RewardDal,
  QuestDal,
  TransactionDal,
  QuestStageDal,
  StageValueDal,
  UserResponseDal,
  UserQuestionTimelineDal,
} = require('../dal');
const { logger } = require('./logger');

async function processDailyQuests(params) {
  const userId = 2;
  try {
    await dailyExplorer({ userId: params.userId });
    await streakMaster({ userId: params.userId });
    await flawlessVitory({ userId: params.userId });
    await focusedLearner({ userId: params.userId });
  } catch (error) {
    logger.error(`Daily Quest Process Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function dailyExplorer(params) {
  const { userId } = params;
  try {
    /* get the quest_id from database */
    const quest = await QuestDal.getByIndex('title', 'Daily Explorer');
    const questId = quest.id;

    /* check if this quest is assigned to user */
    const userActiveQuest = await UserQuestDal.getActiveQuestByQuestId({
      userId,
      questId,
    });
    if (!userActiveQuest) {
      return false;
    }

    /* Get the stage and action value */
    const stage = await QuestStageDal.getByIndex(
      'id',
      userActiveQuest.stage_id,
    );

    let actionValue = await StageValueDal.getAllByIndex('stage_id', stage.id);
    actionValue = actionValue[0].value;

    /* Fetch user progress from the time the quest is assigned to user. */
    let startLimit = new Date(Date.now());
    const userProgress = await UserTagDal.findCurrentDayProgress({
      userId,
      startLimit,
    });
    if (!userProgress) {
      return false;
    }

    /* update the quest progress and status */
    let questProgress = (userProgress / actionValue) * 100;

    /* Case where there has been no progress in quest */
    if (questProgress === userActiveQuest.progress) {
      return false;
    }

    /* Case where there has been some progress in quest but quest is not completed yet */
    if (questProgress > userActiveQuest.progress && questProgress < 100) {
      await UserQuestDal.updateById(userActiveQuest.id, [
        {
          column: 'progress',
          value: questProgress,
        },
      ]);
      return true;
    }

    /* Case whereand quest is completed */
    if (questProgress >= 100) {
      questProgress = 100;

      /* transaction to assign rewards and update quest status */
      const reward = await RewardDal.getByIndex('id', quest.reward_id);
      await TransactionDal.assignRewardsAndUpdateQuestProgress({
        rewardTitle: reward.title,
        rewardId: reward.id,
        userId,
        rewardCount: stage.reward_value,
        userQuestId: userActiveQuest.id,
        questProgress,
      });
    }
    return true;
  } catch (error) {
    logger.error(`Daily Explorer Quest Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function streakMaster(params) {
  const { userId } = params;
  try {
    /* get the quest_id from database */
    const quest = await QuestDal.getByIndex('title', 'Streak Master');
    const questId = quest.id;

    /* check if this quest is assigned to user */
    const userActiveQuest = await UserQuestDal.getActiveQuestByQuestId({
      userId,
      questId,
    });
    if (!userActiveQuest) {
      return false;
    }

    /* Get the stage and action value */
    const stage = await QuestStageDal.getByIndex(
      'id',
      userActiveQuest.stage_id,
    );

    let actionValue = await StageValueDal.getAllByIndex('stage_id', stage.id);
    actionValue = actionValue[0].value;

    /* Fetch user progress from the time the quest is assigned to user. */
    let startLimit = new Date(userActiveQuest.assigned_on * 1);
    let userProgress = await UserResponseDal.findUserResponse({
      userId,
      startLimit,
    });
    if (!userProgress) {
      return false;
    }

    /* Process user response to check the streak whether it is continuous or broken, and what is achieved */
    const userResponseTimes = userProgress.map((response) => {
      response.created_at = new Date(response.created_at).getTime();
      return response.created_at;
    });
    userResponseTimes.sort((a, b) => a - b);
    const { hasMissingDays, streak } = checkDates(userResponseTimes);

    if (hasMissingDays || streak === null) {
      return false;
    }

    let questProgress = (100 / actionValue) * streak;

    /* Case where there has been no progress in quest. This can happen when previous progress is equal to current progress */
    if (Math.floor(questProgress) === Math.floor(userActiveQuest.progress)) {
      return false;
    }

    /* Case where there has been some progress in quest but quest is not completed yet. Only quest progress will be updated in this case */
    if (questProgress > userActiveQuest.progress && questProgress < 100) {
      await UserQuestDal.updateById(userActiveQuest.id, [
        {
          column: 'progress',
          value: questProgress,
        },
      ]);
      return true;
    }

    /* Case where progress is 100 and quest is completed. This will assign rewards to user, add record in reward logs, and update the progress and status of user quest */
    if (questProgress >= 100) {
      questProgress = 100;

      /* assign rewards to user */
      const reward = await RewardDal.getByIndex('id', quest.reward_id);
      await TransactionDal.assignRewardsAndUpdateQuestProgress({
        rewardTitle: reward.title,
        rewardId: reward.id,
        userId,
        rewardCount: stage.reward_value,
        userQuestId: userActiveQuest.id,
        questProgress,
      });
    }
    return true;
  } catch (error) {
    logger.error(`Streak Master Quest Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function flawlessVitory(params) {
  const { userId } = params;
  try {
    /* get the quest_id from database */
    const quest = await QuestDal.getByIndex('title', 'Flawless Victory');
    const questId = quest.id;

    /* check if this quest is assigned to user */
    const userActiveQuest = await UserQuestDal.getActiveQuestByQuestId({
      userId,
      questId,
    });
    if (!userActiveQuest) {
      return false;
    }

    /* Get the stage and action value */
    const stage = await QuestStageDal.getByIndex(
      'id',
      userActiveQuest.stage_id,
    );

    let actionValue = await StageValueDal.getAllByIndex('stage_id', stage.id);
    actionValue = actionValue[0].value;

    /* Fetch user progress from the time the quest is assigned to user. */
    let startLimit = new Date(userActiveQuest.assigned_on * 1);
    let userProgress = await UserTagDal.findFlawlessResponse({
      userId,
      startLimit,
    });
    if (!userProgress || userProgress === 0) {
      return false;
    }

    let questProgress = (userProgress / actionValue) * 100;

    /* Case where there has been no progress in quest. This can happen when previous progress is equal to current progress */
    if (questProgress === userActiveQuest.progress) {
      return false;
    }

    /* Case where there has been some progress in quest but quest is not completed yet. Only quest progress will be updated in this case */
    if (questProgress > userActiveQuest.progress && questProgress < 100) {
      await UserQuestDal.updateById(userActiveQuest.id, [
        {
          column: 'progress',
          value: questProgress,
        },
      ]);
      return true;
    }

    /* Case where progress is 100 and quest is completed. This will assign rewards to user, add record in reward logs, and update the progress and status of user quest */
    if (questProgress >= 100) {
      questProgress = 100;

      /* assign rewards to user */
      const reward = await RewardDal.getByIndex('id', quest.reward_id);
      await TransactionDal.assignRewardsAndUpdateQuestProgress({
        rewardTitle: reward.title,
        rewardId: reward.id,
        userId,
        rewardCount: stage.reward_value,
        userQuestId: userActiveQuest.id,
        questProgress,
      });
    }
    return true;
  } catch (error) {
    logger.error(`Flawless Victory Quest Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function focusedLearner(params) {
  const { userId } = params;
  try {
    /* get the quest_id from database */
    const quest = await QuestDal.getByIndex('title', 'Focused Learner');
    const questId = quest.id;

    /* check if this quest is assigned to user */
    const userActiveQuest = await UserQuestDal.getActiveQuestByQuestId({
      userId,
      questId,
    });
    if (!userActiveQuest) {
      return false;
    }

    /* Get the stage and action value */
    const stage = await QuestStageDal.getByIndex(
      'id',
      userActiveQuest.stage_id,
    );

    let actionValue = await StageValueDal.getAllByIndex('stage_id', stage.id);
    actionValue = actionValue[0].value;

    /* Fetch user progress from the time the quest is assigned to user. */
    let startLimit = new Date(userActiveQuest.assigned_on * 1);
    let userSpentTime = await UserQuestionTimelineDal.getUserSpentTime({
      userId,
      startLimit,
    });
    if (!userSpentTime) {
      return false;
    }

    let isQuestCompleted = false;

    if (userSpentTime === 0) {
      return false;
    }

    userSpentTime = userSpentTime / 1000 / 60;

    let questProgress = (userSpentTime / actionValue) * 100;
    /* Case where there has been no progress in quest. This can happen when previous progress is equal to current progress */
    if (questProgress === userActiveQuest.progress) {
      return false;
    }

    /* Case where there has been some progress in quest but quest is not completed yet. Only quest progress will be updated in this case */
    if (questProgress > userActiveQuest.progress && questProgress < 100) {
      await UserQuestDal.updateById(userActiveQuest.id, [
        {
          column: 'progress',
          value: questProgress,
        },
      ]);
      return true;
    }

    /* Case where progress is 100 and quest is completed. This will assign rewards to user, add record in reward logs, and update the progress and status of user quest */
    if (questProgress >= 100) {
      questProgress = 100;
      isQuestCompleted = true;

      /* assign rewards to user */
      const reward = await RewardDal.getByIndex('id', quest.reward_id);
      await TransactionDal.assignRewardsAndUpdateQuestProgress({
        rewardTitle: reward.title,
        rewardId: reward.id,
        userId,
        rewardCount: stage.reward_value,
        userQuestId: userActiveQuest.id,
        questProgress,
        isQuestCompleted,
      });
    }
    return true;
  } catch (error) {
    logger.error(`Flawless Victory Quest Error against user ${userId}`);
    logger.error(error.message);
  }
}

function checkDates(timestamps) {
  if (!timestamps || timestamps.length === 0) {
    return {
      hasMissingDays: false,
      streak: null,
    };
  }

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

  const streak = Math.ceil((latest - earliest) / (1000 * 60 * 60 * 24)) + 1;

  /* Check if there are missing days between the earliest and latest dates */
  let hasMissingDays = false;
  let currentDate = new Date(earliest);

  while (currentDate < latest) {
    currentDate.setDate(currentDate.getDate() + 1);
    if (!dates.some((date) => date.getTime() === currentDate.getTime())) {
      hasMissingDays = true;
      break;
    }
  }

  return {
    hasMissingDays,
    streak,
  };
}

module.exports = { processDailyQuests };

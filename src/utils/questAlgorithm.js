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
} = require('../dal');
const { logger } = require('./logger');

async function processDailyQuests(params) {
  const userId = 2;
  try {
    await this.dailyExplorer({ userID: params.userId });
    await this.streakMaster({ userID: params.userId });
    await this.flawlessVitory({ userID: params.userId });
  } catch (error) {
    logger.error(`Daily Quest Process Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function dailyExplorer(params) {
  const userId = 2;
  try {
    /* get the quest_id from database based on title 'Daily Explorer' */
    const quest = await QuestDal.getByIndex('title', 'Daily Explorer');
    const questId = quest.id;

    /* check if this quest is assigned against userId, questId */
    const userActiveQuest = await UserQuestDal.getActiveQuestByQuestId({
      userId,
      questId,
    });
    if (!userActiveQuest)
      return {
        userActiveQuest: false,
        userQuestionCount: false,
        questProgress: null,
        questProgressIncreased: false,
        questCompleted: false,
      };

    /* The code will reach here only if there is active Daily Explorer quest against this user.
    Extract the stage from quest against assigned stage. */
    const stage = await QuestStageDal.getByIndex(
      'id',
      userActiveQuest.stage_id,
    );

    let stageValue = await StageValueDal.getAllByIndex('stage_id', stage.id);
    stageValue = stageValue[0];

    /* Fetch user progress for today from user_tag table. */
    const userQuestionCount = await UserTagDal.findCurrentDayProgress({
      userId,
    });
    if (!userQuestionCount)
      return {
        userActiveQuest: true,
        userQuestionCount: false,
        questProgress: null,
        questProgressIncreased: false,
        questCompleted: false,
      };

    let isQuestCompleted = false;
    /* update the quest progress and status */
    let questProgress = (userQuestionCount / stageValue.value) * 100;

    /* Case where there has been no progress in quest. This can happen when previous progress is equal to current progress */
    if (questProgress === userActiveQuest.progress)
      return {
        userActiveQuest: true,
        userQuestionCount: true,
        questProgress,
        questProgressIncreased: false,
        questCompleted: false,
      };

    /* Case where there has been some progress in quest but quest is not completed yet. Only quest progress will be updated in this case */
    if (questProgress > userActiveQuest.progress && questProgress < 100) {
      await UserQuestDal.updateById(userActiveQuest.id, [
        {
          column: 'progress',
          value: questProgress,
        },
      ]);
      return {
        userActiveQuest: true,
        userQuestionCount: true,
        questProgress,
        questProgressIncreased: true,
        questCompleted: false,
      };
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
    return {
      userActiveQuest: true,
      userQuestionCount: true,
      questProgress,
      questProgressIncreased: true,
      questCompleted: true,
    };
  } catch (error) {
    logger.error(`Daily Explorer Quest Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function streakMaster(params) {
  const userId = 2;
  try {
    /* get the quest_id from database based on title 'StreakMaster' */
    const quest = await QuestDal.getByIndex('title', 'Streak Master');
    const questId = quest.id;

    /* check if this quest is assigned against userId, questId */
    let userActiveQuest = await UserQuestDal.getActiveQuestByQuestId({
      userId,
      questId,
    });
    if (!userActiveQuest)
      return {
        userActiveQuest: false,
        userProgress: false,
        streak: false,
        questProgress: null,
        questProgressIncreased: false,
        questCompleted: false,
      };

    /* The code will reach here only if there is active Streak Master quest against this user.
    Extract the stage from quest against assigned stage. */
    const stage = await QuestStageDal.getByIndex(
      'id',
      userActiveQuest.stage_id,
    );

    /* Extract the streak that is to be achieved */
    let stageValue = await StageValueDal.getAllByIndex('stage_id', stage.id);
    stageValue = stageValue[0];
    const streakValue = stageValue.value;

    /* Fetch user progress from the time the streak quest is assigned to user. */
    let startLimit = new Date(userActiveQuest.assigned_on * 1);
    let userResponses = await UserResponseDal.findUserResponse({
      userId,
      startLimit,
    });
    if (!userResponses) {
      return {
        userActiveQuest: true,
        userProgress: false,
        streak: false,
        questProgress: null,
        questProgressIncreased: false,
        questCompleted: false,
      };
    }

    /* Process user response to check the streak whether it is continuous or broken, and what is achieved */
    const userResponseTimes = userResponses.map((response) => {
      response.created_at = new Date(response.created_at).getTime();
      return response.created_at;
    });
    userResponseTimes.sort((a, b) => a - b);
    const { hasMissingDays, streak } = checkDates(userResponseTimes);

    let isQuestCompleted = false;

    if (hasMissingDays) {
      return {
        userActiveQuest: true,
        userProgress: true,
        streak: false,
        questProgress: null,
        questProgressIncreased: false,
        questCompleted: false,
      };
    }

    if (streak === null) {
      return {
        userActiveQuest: true,
        userProgress: true,
        streak: false,
        questProgress: null,
        questProgressIncreased: false,
        questCompleted: false,
      };
    }

    let questProgress = (100 / streakValue) * streak;

    /* Case where there has been no progress in quest. This can happen when previous progress is equal to current progress */
    if (Math.floor(questProgress) === Math.floor(userActiveQuest.progress)) {
      return {
        userActiveQuest: true,
        userProgress: true,
        streak: true,
        questProgress,
        questProgressIncreased: false,
        questCompleted: false,
      };
    }

    /* Case where there has been some progress in quest but quest is not completed yet. Only quest progress will be updated in this case */
    if (questProgress > userActiveQuest.progress && questProgress < 100) {
      await UserQuestDal.updateById(userActiveQuest.id, [
        {
          column: 'progress',
          value: questProgress,
        },
      ]);
      return {
        userActiveQuest: true,
        userProgress: true,
        streak: true,
        questProgress,
        questProgressIncreased: true,
        questCompleted: false,
      };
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
    return {
      userActiveQuest: true,
      userProgress: true,
      streak: true,
      questProgress,
      questProgressIncreased: true,
      questCompleted: true,
    };
  } catch (error) {
    logger.error(`Streak Master Quest Error against user ${userId}`);
    logger.error(error.message);
  }
}

async function flawlessVitory(params) {
  const userId = 2;
  try {
    /* get the quest_id from database based on title 'Flawless Victory' */
    const quest = await QuestDal.getByIndex('title', 'Flawless Victory');
    const questId = quest.id;

    /* check if this quest is assigned against userId, questId */
    let userActiveQuest = await UserQuestDal.getActiveQuestByQuestId({
      userId,
      questId,
    });
    if (!userActiveQuest)
      return {
        userActiveQuest: false,
        userProgress: false,
        userFlawlessLessons: false,
        questProgress: null,
        questProgressIncreased: false,
        questCompleted: false,
      };

    /* The code will reach here only if there is active Flawless Victory quest against this user.
    Extract the stage from quest against assigned stage. */
    const stage = await QuestStageDal.getByIndex(
      'id',
      userActiveQuest.stage_id,
    );

    /* Extract the value of action that is to be achieved */
    let actionValue = await StageValueDal.getAllByIndex('stage_id', stage.id);
    actionValue = actionValue[0].value;

    /* Fetch user progress from the time the streak quest is assigned to user. */
    let startLimit = new Date(userActiveQuest.assigned_on * 1);
    let userFlawlessLessons = await UserTagDal.findFlawlessResponse({
      userId,
      startLimit,
    });
    if (!userFlawlessLessons) {
      return {
        userActiveQuest: true,
        userProgress: false,
        userFlawlessLessons: false,
        questProgress: null,
        questProgressIncreased: false,
        questCompleted: false,
      };
    }

    let isQuestCompleted = false;

    if (userFlawlessLessons === 0) {
      return {
        userActiveQuest: true,
        userProgress: true,
        userFlawlessLessons: false,
        questProgress: null,
        questProgressIncreased: false,
        questCompleted: false,
      };
    }

    let questProgress = (userFlawlessLessons / actionValue) * 100;

    /* Case where there has been no progress in quest. This can happen when previous progress is equal to current progress */
    if (questProgress === userActiveQuest.progress) {
      return {
        userActiveQuest: true,
        userProgress: true,
        userFlawlessLessons: true,
        questProgress,
        questProgressIncreased: false,
        questCompleted: false,
      };
    }

    /* Case where there has been some progress in quest but quest is not completed yet. Only quest progress will be updated in this case */
    if (questProgress > userActiveQuest.progress && questProgress < 100) {
      await UserQuestDal.updateById(userActiveQuest.id, [
        {
          column: 'progress',
          value: questProgress,
        },
      ]);
      return {
        userActiveQuest: true,
        userProgress: true,
        userFlawlessLessons: true,
        questProgress,
        questProgressIncreased: true,
        questCompleted: false,
      };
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
    return {
      userActiveQuest: true,
      userProgress: true,
      userFlawlessLessons: true,
      questProgress,
      questProgressIncreased: true,
      questCompleted: true,
    };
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

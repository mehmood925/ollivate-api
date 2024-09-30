const { CONSTANTS } = require('../constant/constant');
const {
  UserTagDal,
  UserQuestDal,
  RewardDal,
  QuestDal,
  TransactionDal,
  QuestStageDal,
  StageValueDal,
} = require('../dal');
const { logger } = require('./logger');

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

module.exports = { dailyExplorer };

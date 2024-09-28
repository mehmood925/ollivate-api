const { CONSTANTS } = require('../constant/constant');
const {
  UserTagDal,
  UserQuestDal,
  RewardDal,
  QuestDal,
  TransactionDal,
} = require('../dal');
const { logger } = require('./logger');

async function dailyExplorer(params) {
  const userId = 2;
  try {
    /* get the quest_id from database based on title 'Daily Explorer' */
    const quest = await QuestDal.getByIndex('title', 'Daily Explorer');
    console.log({ quest });
    const questId = quest.id;
    console.log({ userId });
    console.log({ questId });
    /* check if this quest is assigned against userId, questId */
    const userActiveQuest = await UserQuestDal.getActiveQuestByQuestId({
      userId,
      questId,
    });
    console.log({ userActiveQuest });

    if (!userActiveQuest) return false;

    /* The code will reach here only if there is active Daily Explorer quest against this user.
  Extract the stage from quest against assigned stage. */
    const stage = quest.stages[`stage${userActiveQuest.quest_level}`];
    console.log({ stage });

    /* Fetch user progress for today from user_tag table. */
    const userQuestionCount = await UserTagDal.findCurrentDayProgress({
      userId,
    });
    console.log({ userQuestionCount });
    if (!userQuestionCount) return false;

    /* update the quest progress and status */
    let questProgress = (userQuestionCount / stage.x_action_count) * 100;
    let isComplete = false;
    console.log({ questProgress });
    console.log({ isComplete });

    if (questProgress === 100) {
      isComplete = true;
    }
    console.log({ isComplete });

    /* assign rewards to user */
    const reward = await RewardDal.getByIndex('id', stage.reward_id);
    console.log({ reward });
    await TransactionDal.assignRewardsAndUpdateQuestProgress({
      rewardTitle: reward.title,
      userId,
      rewardCount: stage.reward_value,
      userQuestId: userActiveQuest.id,
      questProgress,
      isComplete,
    });
    return true;
  } catch (error) {
    logger.error(`Daily Explorer Quest Error against user `, userId);
    logger.error(error);
  }
}

module.exports = { dailyExplorer };

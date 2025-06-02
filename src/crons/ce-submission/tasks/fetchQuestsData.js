const { CONSTANTS } = require("../../../constant/constant");
const {
    QuestDal,
    CrnaUserQuestDal,
    QuestStageDal,
    RoleDal,
    QuestValueDal,
    UserDal,
    StageValueDal
} = require("../../../dal");
const { logger } = require("../../../utils/logger");

async function fetchQuestData(params) {
    const { userIds } = params;
    if (!Array.isArray(userIds) || userIds.length === 0) return [];

    try {
        const { id: roleId } = await RoleDal.getByIndex("title", CONSTANTS.CRNA);
        const quest = await QuestDal.getByFilter({
            filter: { title: CONSTANTS.QUESTS.CE_SUBMISSION, role_id: roleId }
        });

        if (!quest?.id) return [];

        const questId = quest.id;
        console.log(questId)
        const [usersActiveQuests, allQuestStages, users] = await Promise.all([
            CrnaUserQuestDal.getUsersActiveQuestsByQuestId({ userIds, questId }),
            QuestStageDal.getAllByIndex("quest_id", questId),
            UserDal.getUsersByIds(userIds)
        ]);
        // console.log(usersActiveQuests)
        if (!usersActiveQuests.length || !allQuestStages.length) return [];

        const stageIdToStageMap = new Map(allQuestStages.map(stage => [stage.id, stage]));
        const stageIds = allQuestStages.map(stage => stage.id);

        const allStageValues = await StageValueDal.getAllByQuestIds(stageIds);
        const stageIdToValuesMap = new Map();

        for (const val of allStageValues) {
            if (!stageIdToValuesMap.has(val.stage_id)) {
                stageIdToValuesMap.set(val.stage_id, []);
            }
            stageIdToValuesMap.get(val.stage_id).push(val.value);
        }

        const results = [];

        for (const userQuest of usersActiveQuests) {
            const ceCredits = users.find(user => user.id === userQuest.user_id)?.ce_credits;
            const stage = stageIdToStageMap.get(userQuest.stage_id);
            console.log(stage)
            if (!stage) continue;

            const values = stageIdToValuesMap.get(stage.id);
            console.log(values)
            if (!values || values.length === 0) continue;

            results.push({
                userId: userQuest.user_id,
                userActiveQuest: {
                    id: userQuest.id,
                    progress: userQuest.progress,
                    assigned_on: userQuest.assigned_on,
                    user_id: userQuest.user_id
                },
                actionValue: values.length === 1 ? values[0] : values,
                ceCredits
            });
        }

        return results;
    } catch (error) {
        logger.error(`CE Submission Quest Error: ${error.message}`);
        return [];
    }
}

module.exports = fetchQuestData;

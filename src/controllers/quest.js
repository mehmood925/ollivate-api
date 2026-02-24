const { QuestService } = require('../service/quest');
const moment = require('moment-timezone');

class QuestController {

    static async assignQuestAtRegisteration(params) {
        const { roleId, userId, timezone } = params;
        const questAndstages = await QuestService.fetchQuestAndStages(roleId)
        let requiredRandSelIds = 3
        let randomSelIdsCount = 0
        let userQuest = []
        const {questIds, questHash} = QuestController.getDailyQuestIdsAndStages(questAndstages)
        const ceQuestId = questAndstages.find(quest => quest.quest_title === 'CE Submission')?.quest_id
        while(randomSelIdsCount < requiredRandSelIds) {
            let selectedId = QuestController.getRandomQuest(questIds)
            let alreadyExist = userQuest.filter(quest => quest.questId === selectedId )
            if(alreadyExist.length === 0) {
                const questHashObj = questHash[selectedId]
                let questId = questHashObj.questId
                let stageId = questHashObj.stages[0].stage_id
                let duration = questHashObj.stages[0].duration
                const isCeQuest = questId === ceQuestId
                const {assignTimeUTC, expireTimeUTC} = QuestController.calculateNextAssignExpireTime(timezone, duration)
                const obj = {
                    quest_id: questId,
                    user_id: userId,
                    assigned_on: assignTimeUTC,
                    expires_on: isCeQuest ? -1 : expireTimeUTC,
                    progress: 0,
                    is_complete: false,
                    stage_id: stageId
                }
                await QuestService.createUserQuest(obj, roleId)
                randomSelIdsCount++
                userQuest.push(questHashObj)
            }
            
        }
       
    }

    static calculateNextAssignExpireTime = (userTimezone, duration) => {
        try {
            const currentTime = moment.tz(userTimezone);    
            const comingMidnight = currentTime.clone().endOf('day').add(duration - 1,'day').add(1, 'second');
    
            // Step 4: Convert both to UTC
            const assignTimeUTC = currentTime.clone().utc().valueOf();
            const expireTimeUTC = comingMidnight.clone().utc().valueOf();
    
            return {assignTimeUTC, expireTimeUTC}
    
        } catch (error) {
            throw new Error(error?.message, 'Error in calculateNextAssignExpireTime');
        }
    }

    static getDailyQuestIdsAndStages = (questAndstages) => {
        try {
            let questHash = {}
            let questIds = []
            questAndstages.forEach(obj => {
                if(questHash[obj.quest_id] === undefined) {
                    questHash[obj.quest_id] = {questId: obj.quest_id, stages: [obj]}
                    questIds.push(obj.quest_id)
                } else {
                    questHash[obj.quest_id].stages.push(obj)
                }
            })
            return {questIds, questHash}
        } catch (error) {
            throw new Error(error?.message || 'Error in getDailyQuestIdsAndStages') 
        }
    }

    static getRandomQuest = (questIds) => {
        if (questIds.length === 0) return null;  
        const randomIndex = Math.floor(Math.random() * questIds.length);
        return questIds[randomIndex];
    }
}

module.exports = {QuestController}

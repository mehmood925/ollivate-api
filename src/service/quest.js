const { UserQuestDal } = require('../dal');
const { QuestDal } = require('../dal/quest');

class QuestService { 

    static async fetchQuestAndStages() {
        return QuestDal.fetchDailyQuestAndStages()
    }

    static async fetchQuestIds() {
        return QuestDal.fetchQuestIds()
    }

    static async createUserQuest(userQuest) {
        return UserQuestDal.create(userQuest)
    }
}

module.exports = {  QuestService };
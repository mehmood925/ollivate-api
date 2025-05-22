const { CONSTANTS } = require('../constant/constant');
const { UserQuestDal } = require('../dal');
const { CrnaUserQuestDal } = require('../dal/crnaUserQuest');
const { QuestDal } = require('../dal/quest');
const { getUserRole } = require('../utils/authorization');

class QuestService { 

    static async fetchQuestAndStages(roleId) {
        return QuestDal.fetchDailyQuestAndStages(roleId)
    }

    static async fetchQuestIds() {
        return QuestDal.fetchQuestIds()
    }

    static async createUserQuest(userQuest, roleId) {
        const { title: roleTitle } = await getUserRole(roleId)
        if(roleTitle === CONSTANTS.ROLE_CRNA) {
            return CrnaUserQuestDal.create(userQuest)
        }
        return UserQuestDal.create(userQuest)
    }
}

module.exports = {  QuestService };
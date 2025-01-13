const { CONSTANTS } = require("../constant/constant");
const { UserNotesDal } = require("../dal/userNotes");
const { UserStarredDal } = require("../dal/userStarred");

module.exports.canUserCreateMoreNote = async(userId, subscriptionId) => {
    if(subscriptionId &&  subscriptionId != 1) return true;
    const totalNotes = await UserNotesDal.countAllUserNotesByIndex('user_id', userId);
    if(totalNotes >= CONSTANTS.FREE_USER_NOTES_LIMIT) return false;
    return true;
}

module.exports.canUserStarredMoreQuestion = async(userId, subscriptionId) => {
    if(subscriptionId &&  subscriptionId != 1) return true;
    const totalStarredCount = await UserStarredDal.countAllUserStarredByIndex('user_id', userId);
    if(totalStarredCount >= CONSTANTS.FREE_USER_STARRED_LIMIT) return false;
    return true;
}
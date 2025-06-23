const { CONSTANTS } = require("../constant/constant");
const { UserDal } = require("../dal");
const { SubscriptionDal } = require("../dal/subscriptions");
const { UserNotesDal } = require("../dal/userNotes");
const { UserStarredDal } = require("../dal/userStarred");

module.exports.canUserCreateMoreNote = async(userId, subscriptionId, roleType) => {
    if(roleType == CONSTANTS.CRNA) return true;
    const totalNotes = await UserNotesDal.countAllUserNotesByIndex('user_id', userId, roleType);
    if(totalNotes < CONSTANTS.FREE_USER_NOTES_LIMIT) return true;
    // Allow unlimited notes for free trial
    const user = await UserDal.getByIndex('id', userSubscription.userId)
    if((user?.free_trial_status !== CONSTANTS?.ACTIVE && !subscriptionId && totalNotes >= CONSTANTS.FREE_USER_NOTES_LIMIT)) return false;
    const subscription = await SubscriptionDal.getSubscriptionById(subscriptionId);
    if(user?.free_trial_status !== CONSTANTS?.ACTIVE && subscription.sub_title == "Free" && totalNotes >= CONSTANTS.FREE_USER_NOTES_LIMIT) return false;
    return true;
}

module.exports.canUserStarredMoreQuestion = async(userId, subscriptionId,roleType) => {
    if(roleType == CONSTANTS.CRNA) return true;
    const totalStarredCount = await UserStarredDal.countAllUserStarredByIndex('user_id', userId, roleType)
    if(totalStarredCount < CONSTANTS.FREE_USER_STARRED_LIMIT) return true;
     // Allow unlimited notes for free trial
     const user = await UserDal.getByIndex('id', userSubscription.userId)
    if(user?.free_trial_status !== CONSTANTS?.ACTIVE && !subscriptionId && totalStarredCount >= CONSTANTS.FREE_USER_STARRED_LIMIT) return false;
    const subscription = await SubscriptionDal.getSubscriptionById(subscriptionId);
    if(user?.free_trial_status !== CONSTANTS?.ACTIVE && subscription.sub_title == "Free" && totalStarredCount >= CONSTANTS.FREE_USER_STARRED_LIMIT) return false;
    return true;
}

module.exports.hasUserPremiumSubscription = async(subscriptionId) => {
    const subscription = await SubscriptionDal.getSubscriptionById(subscriptionId);
    return subscription.sub_title !== "Free";
}
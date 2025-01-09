const { SubscriptionDal } = require('../dal/subscriptions');
class SubscriptionService {
    
    static async listSubscriptions(user_id) {
        try {
          const subscriptions = await SubscriptionDal.listSubscriptionsWithUser({user_id});
          return subscriptions;
        } catch (error) {
          console.error("Error fetching subscriptions with plans:", error);
          throw new Error("Unable to fetch subscriptions with plans");
        }
      }
      
}
module.exports = { SubscriptionService };
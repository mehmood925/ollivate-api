const { SubscriptionDal } = require('../dal/subscriptions');
class SubscriptionService {
    
    static async listSubscriptions() {
        try {
          const subscriptions = await SubscriptionDal.listSubscriptions();
          return subscriptions;
        } catch (error) {
          console.error("Error fetching subscriptions with plans:", error);
          throw new Error("Unable to fetch subscriptions with plans");
        }
      }
      
}
module.exports = { SubscriptionService };
const { SubscriptionDal } = require('../dal/subscriptions');
const appleReceiptVerify = require("node-apple-receipt-verify");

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

  static #validateIosReceipt(receipt){
    appleReceiptVerify.config({
      secret: process.env.APPLE_SHARED_SECRET, // Shared secret from App Store Connect
      environment: [process.env.APPLE_ENVIRONMENT], // Can be 'production' or 'sandbox'
      ignoreExpired: false,
    });
    return appleReceiptVerify.validate({ receipt })
  }

  static async validateReceipt(params) {
    const { platform, receipt } = params;
    if(platform === "ios") return this.#validateIosReceipt(receipt);
    if(platform === "android") {}// do android based validation rule/check
  }
}
module.exports = { SubscriptionService };
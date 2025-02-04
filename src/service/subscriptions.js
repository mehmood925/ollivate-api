const { CONSTANTS } = require('../constant/constant');
const { UserDal } = require('../dal');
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

  static async #validateIosReceipt(receipt) {
    const receiptData = {
      'receipt-data': receipt, // The base64-encoded receipt from the client
      'password': process.env.APPLE_SHARED_SECRET, // Your shared secret from App Store Connect
    };

    try {
      // Send POST request to Apple's endpoint
      const response = await fetch(process.env.APPLE_RECEIPT_VALIDATION_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(receiptData),
      });

      const data = await response.json();

      // Response will have the status of the receipt validation
      if (data.status === 0) {
        // Receipt is valid, do something with the validated data
        return data;
      } else {
        // Handle errors based on status code
        throw new Error(`Receipt validation failed with status: ${data.status}`);
      }
    } catch (error) {
      throw error;
    }
  }

  static async validateReceipt(params) {
    const { platform, receipt, userId } = params;
    if(platform === CONSTANTS.IOS) {
      const receiptValidated = await this.#validateIosReceipt(receipt);
      if(receiptValidated?.receipt?.in_app?.length){
        const latestTransaction = receiptValidated?.receipt?.in_app?.[0];
        await UserDal.updateById(userId, [
          { column: 'ios_transaction_id', value: latestTransaction?.original_transaction_id },
          { column: 'subscription_buying_platform', value: CONSTANTS.IOS }
        ])
      }
      return receiptValidated;
    }
    if(platform === CONSTANTS.ANDROID) {}// do android based validation rule/check
  }
}
module.exports = { SubscriptionService };
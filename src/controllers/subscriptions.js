const { SubscriptionService } = require('../service/subscriptions');
const { responseHandler } = require('../utils/response');

class SubscriptionController {
  static async listSubscriptions(req, res, next) {
    try {
      const result = await SubscriptionService.listSubscriptions();
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { SubscriptionController };
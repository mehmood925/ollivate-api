const { SubscriptionService } = require('../service/subscriptions');
const { responseHandler } = require('../utils/response');

class SubscriptionController {
  static async listSubscriptions(req, res, next) {
    try {
      const user = req.headers.loggedUser;
      const result = await SubscriptionService.listSubscriptions(user);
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
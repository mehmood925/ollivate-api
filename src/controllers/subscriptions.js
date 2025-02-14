const errorMessages = require('../constant/error-messages');
const { SubscriptionService } = require('../service/subscriptions');
const CustomError = require('../utils/error');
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

  static async validateReceipt(req, res, next) {
    try {
      const { body, headers } = req;
      body.userId = headers.loggedUser.id;
      console.log(24)
      const result = await SubscriptionService.validateReceipt(body);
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
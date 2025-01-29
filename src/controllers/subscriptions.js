const errorMessages = require('../constant/error-messages');
const { SubscriptionService } = require('../service/subscriptions');
const CustomError = require('../utils/error');
const { responseHandler } = require('../utils/response');
const { ServiceUnavailableError } = require("node-apple-receipt-verify");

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
      const { body } = req;
      const result = await SubscriptionService.validateReceipt(body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      if (error instanceof ServiceUnavailableError) return next(new CustomError(errorMessages.SERVICE_UNAVAILABLE));
      return next(error);
    }
  }
}

module.exports = { SubscriptionController };
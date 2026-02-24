const errorMessages = require('../constant/error-messages');
const { SubscriptionService } = require('../service/subscriptions');
const CustomError = require('../utils/error');
const { logger } = require('../utils/logger');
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
      logger.info("Inside validate receipt API")
      const { body, headers } = req;
      body.userId = headers.loggedUser.id;
      logger.info("User ID: " + body.userId)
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
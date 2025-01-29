const { PaymentCreationService } = require('../service/paymentCreation');
const { responseHandler } = require('../utils/response');

class WebhookController {
  static async handleStripeWebhook(req, res, next) {
    try {
      const result = await PaymentCreationService.handleStripeWebhook(req, res);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

 



}

module.exports = { WebhookController };
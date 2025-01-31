const { PaymentCreationService } = require('../service/paymentCreation');
const jwt = require("jsonwebtoken");   
const { responseHandler } = require('../utils/response');
const { WebhookService } = require('../service/webhook');
const errorMessages = require('../constant/error-messages');
const CustomError = require('../utils/error');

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
 
  static handleAppleIAPNotifications(req, res, next){
    const notification = req.body;
    console.log(notification, "Request Body");

    try {
      const signedPayload = notification.signedPayload;
      const decodedPayload = jwt.decode(signedPayload);

      if (!decodedPayload) throw new CustomError(errorMessages.FAILED_TO_DECODE_IAP_NOTIFICATIONS_PAYLOAD);

      const notificationType = decodedPayload.notificationType;
      WebhookService.handleAppleIAPNotifications(notificationType)

      return responseHandler({
        response: res,
        result: true,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { WebhookController };
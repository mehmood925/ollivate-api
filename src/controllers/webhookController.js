const jwt = require("jsonwebtoken");  
const { PaymentCreationService } = require('../service/paymentCreation'); 
const { responseHandler } = require('../utils/response');
const { WebhookService } = require('../service/webhook');
const errorMessages = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { logger } = require("../utils/logger");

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
 
  static async handleAppleIAPNotifications(req, res, next){
    console.log('Testing')
    console.log('inside handle apple iap notifications at: ' + new Date())
    const {body} = req
    const notification = body;
    try {
      const signedPayload = notification.signedPayload;
      const decodedPayload = jwt.decode(signedPayload);
      if (!decodedPayload) throw new CustomError(errorMessages.FAILED_TO_DECODE_IAP_NOTIFICATIONS_PAYLOAD);
      await WebhookService.handleAppleIAPNotifications(
        decodedPayload
      )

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
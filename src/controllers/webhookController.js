const { PaymentCreationService } = require('../service/paymentCreation');
const jwt = require("jsonwebtoken");   
const { responseHandler } = require('../utils/response');
const CustomError = require('../utils/error');
const errorMessages = require('../constant/error-messages');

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

      if (!decodedPayload) return res.status(401).send("Failed to decode signedPayload");

      const notificationType = decodedPayload.notificationType;
      console.log("Received Notification Type:", notificationType);

      switch (notificationType) {
        case "INITIAL_BUY":
          console.log("User completed an initial subscription purchase.");
          //Occurs at the user’s initial purchase of the subscription. Store latest_receipt on your server as a token to verify the user’s subscription status at any time by validating it with the App Store.
          break;
        case "INTERACTIVE_RENEWAL":
          console.log("User manually renewed their subscription before expiration.");
          break;
        case "DID_CHANGE_RENEWAL_PREF":
          console.log("User changed their subscription renewal preference.");
          break;
        case "DID_FAIL_TO_RENEW":
          console.log("Subscription failed to renew due to a billing issue.");
          //Indicates a subscription that failed to renew due to a billing issue. Check is_in_billing_retry_period to retrieve the current retry status of the subscription. Check grace_period_expires_date to get the new service expiration date if the subscription is in a billing grace period.
          break;
        case "DID_RECOVER":
          console.log("Expired subscription recovered through a billing retry.");
          //Indicates a successful automatic renewal of an expired subscription that failed to renew in the past. Check expires_date to determine the next renewal date and time.
          break;
        case "DID_RENEW":
          console.log("Subscription successfully auto-renewed.");
          //Indicates that a customer’s subscription has successfully auto-renewed for a new transaction period. Provide the customer with access to the subscription’s content or service.
          break;
        case "CANCEL":
          console.log("Subscription canceled by Apple Support or refunded.");
          break;
        case "GRACE_PERIOD_EXPIRED":
          console.log("User didn't resolve billing issues before grace period ended.");
          break;
        case "PRICE_INCREASE_CONSENT":
          console.log("User hasn't accepted a subscription price increase yet.");
          break;
        case "REFUND":
          console.log("User received a refund, and the subscription was revoked.");
          break;
        case "REVOKE":
          console.log("Subscription was revoked due to fraud or other issues.");
          break;
        case "RENEWAL_EXTENDED":
          console.log("Apple extended the user's renewal date.");
          break;
        default:
          console.error("Unknown notification type:", notificationType);
      }

      return responseHandler({
        response: res,
        result: true,
      });
    } catch (error) {
      return next(new CustomError(errorMessages.ERROR_PROCESSING_IAP_NOTIFICATIONS));
    }
  }
}

module.exports = { WebhookController };
const { FcmService } = require('../utils/fcm');
const { responseHandler } = require('../utils/response');
const CustomError = require('../utils/error');
const errorMessages = require('../constant/error-messages');

class FcmController {
  static async sendPushNotification(req, res, next) {
    try {
      if (req.body.apiKey !== process.env.FCM_API_KEY) {
        throw new CustomError({
          message: errorMessages.INVALID_API_KEY.message,
          code: 400,
        });
      }
      const result = await FcmService.sendPushNotification(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { FcmController };

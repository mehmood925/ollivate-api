const { PaymentCreationService } = require('../service/paymentCreation');
const { responseHandler } = require('../utils/response');

class PaymentController {
  static async processPaymentsAndSubscription(req, res, next) {
    try {
      const data = req.body;
      const user = req.headers.loggedUser;
      const result = await PaymentCreationService.createPayment(data, user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async confirmPayment(req, res, next) {
    try {
      const data = req.body;
      const user = req.headers.loggedUser;
      const result = await PaymentCreationService.confirmPayment(data, user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  
  static async updatePayment(req, res, next) {
    try {
      const data = req.body;
      const user = req.headers.loggedUser;
      const result = await PaymentCreationService.updatePayment(data, user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

}

module.exports = { PaymentController };
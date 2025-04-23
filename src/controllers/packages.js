const { PackagesService } = require('../service/packages');
const { PaymentCreationService } = require('../service/paymentCreation');
const { responseHandler } = require('../utils/response');

class PackagesController {
  static async listPackages(req, res, next) {
    try {
      const user = req.headers.loggedUser;
      const result = await PackagesService.listPackages(user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async buyCoins(req, res, next) {
    try {
      const user = req.headers.loggedUser;
      const data = req.body;
      const result = await PackagesService.buyCoins(user, data);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async buyCredits(req, res, next) {
    try {
      const user = req.headers.loggedUser;
      const data = req.body;
      const result = await PackagesService.buyCredits(user, data);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
  

  static async listUserPaymentHistory(req, res, next) {
    try {
      const user = req.headers.loggedUser;
      const result = await PackagesService.listUserPaymentHistory(user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { PackagesController };

const { PaymentCreationService } = require('../service/paymentCreation');
const { responseHandler } = require('../utils/response');

class PaymentController {
  static async createUserPayment(req, res, next) {
    try {
      const data = req.body;
      // const user = req.headers.loggedUser;
      const user = {id: 10};
      const result = await PaymentCreationService.createUserPayment(data, user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async confirmUserPayment(req, res, next) {
    try {
      const data = req.body;
      const user = req.headers.loggedUser;
      const result = await PaymentCreationService.confirmUserPayment(data, user);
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
      // const user = req.headers.loggedUser;
      const user = {id: 10}
      const result = await PaymentCreationService.updatePayment(data, user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async cancelSubscriptionSchedule(req, res, next) {
    try {
      const data = req.body;
      // const user = req.headers.loggedUser;
      const user = {id: 10}
      const result = await PaymentCreationService.cancelSubscriptionSchedule(data, user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async cancelSubscription(req, res, next){
    try {
      const data = req.body;
      // const user = req.headers.loggedUser;
      const user = {id: 10};
      const result = await PaymentCreationService.cancelSubscription(data, user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }


  static async listUserPaymentHistory(req, res, next){
    try {
      const user = req.headers.loggedUser;
      const result = await PaymentCreationService.listUserPaymentHistory(user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listUserPaymentMethodHistory(req, res, next){
    try {
      const user = req.headers.loggedUser;
      const result = await PaymentCreationService.listUserPaymentMethodHistory(user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }


  


  static async addUserPaymentMethod(req, res, next){
    try {
      const data = req.body;
      const user = req.headers.loggedUser;
      const result = await PaymentCreationService.createUserPaymentMethod(data, user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateUserPaymentMethod(req, res, next){
    try {
      const data = req.body;
      const user = req.headers.loggedUser;
      const result = await PaymentCreationService.updateUserPaymentMethod(data, user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async removeUserPaymentMethod(req, res, next){
    try {
      const data = req.body;
      const user = req.headers.loggedUser;
      const result = await PaymentCreationService.removeUserPaymentMethod(data, user);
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
const express = require('express');
const { PaymentController } = require('../controllers/paymentCreation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const paymentsRouter = express.Router();


const validationMiddleware = require('../middleware/validation');
const paymentValidations = require('../validations/payments');
paymentsRouter.post(
  '/createPayment',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(paymentValidations.createPaymentSchema),
  PaymentController.processPaymentsAndSubscription,
);
paymentsRouter.post(
  '/confirmPayment',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(paymentValidations.confirmPaymentSchema),
  PaymentController.confirmPayment,
);

paymentsRouter.post(
  '/updatePayment',
  authMiddleware([CONSTANTS.USER]),
  PaymentController.updatePayment,
);

module.exports = paymentsRouter;
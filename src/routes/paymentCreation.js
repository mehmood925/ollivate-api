const express = require('express');
const { PaymentController } = require('../controllers/paymentCreation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const paymentsRouter = express.Router();



const validationMiddleware = require('../middleware/validation');
const paymentValidations = require('../validations/payments');
paymentsRouter.post(
  '/createUserPayment',
  // authMiddleware([CONSTANTS.USER]),
  // validationMiddleware(paymentValidations.createPaymentSchema),
  PaymentController.createUserPayment
);
paymentsRouter.post(
  '/confirmUserPayment',
  // authMiddleware([CONSTANTS.USER]),
  // validationMiddleware(paymentValidations.confirmPaymentSchema),
  PaymentController.confirmUserPayment,
);

paymentsRouter.post(
  '/updateUserSubscription',
  // authMiddleware([CONSTANTS.USER]),
  PaymentController.updatePayment,
);

paymentsRouter.put(
  '/cancelSubscriptionSchedule',
  // authMiddleware([CONSTANTS.USER]),
  PaymentController.cancelSubscriptionSchedule,
);

paymentsRouter.put(
  '/cancelSubscription',
  // authMiddleware([CONSTANTS.USER]),
  PaymentController.cancelSubscription,
);


paymentsRouter.post(
  '/cancelSubscription',
  authMiddleware([CONSTANTS.USER]),
  PaymentController.cancelSubscription,
);

paymentsRouter.get(
  '/listUserPaymentHistory',
  authMiddleware([CONSTANTS.USER]),
  PaymentController.listUserPaymentHistory,

)




paymentsRouter.post(
  '/addUserPaymentMethod',
  authMiddleware([CONSTANTS.USER]),
  PaymentController.addUserPaymentMethod,
)

paymentsRouter.put(
  '/updateUserPaymentMethod',
  authMiddleware([CONSTANTS.USER]),
  PaymentController.updateUserPaymentMethod,
)
paymentsRouter.delete(
  '/removeUserPaymentMethod',
  authMiddleware([CONSTANTS.USER]),
  PaymentController.removeUserPaymentMethod,
)



paymentsRouter.get(
  '/listUserPaymentMethodHistory',
  authMiddleware([CONSTANTS.USER]),
  PaymentController.listUserPaymentMethodHistory,

)




module.exports = paymentsRouter;
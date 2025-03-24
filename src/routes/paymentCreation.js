const express = require('express');
const { PaymentController } = require('../controllers/paymentCreation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const paymentsRouter = express.Router();



const validationMiddleware = require('../middleware/validation');
const paymentValidations = require('../validations/payments');
paymentsRouter.post(
  '/createUserPayment',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(paymentValidations.createPaymentSchema),
  PaymentController.createUserPayment
);
paymentsRouter.post(
  '/confirmUserPayment',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(paymentValidations.confirmPaymentSchema),
  PaymentController.confirmUserPayment,
);

paymentsRouter.post(
  '/updateUserSubscription',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  PaymentController.updatePayment,
);

paymentsRouter.put(
  '/cancelSubscriptionSchedule',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  PaymentController.cancelSubscriptionSchedule,
);

paymentsRouter.put(
  '/cancelSubscription',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  PaymentController.cancelSubscription,
);


paymentsRouter.post(
  '/cancelSubscription',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  PaymentController.cancelSubscription,
);

paymentsRouter.get(
  '/listUserPaymentHistory',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  PaymentController.listUserPaymentHistory,

)




paymentsRouter.post(
  '/addUserPaymentMethod',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  PaymentController.addUserPaymentMethod,
)

paymentsRouter.put(
  '/updateUserPaymentMethod',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  PaymentController.updateUserPaymentMethod,
)
paymentsRouter.delete(
  '/removeUserPaymentMethod',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  PaymentController.removeUserPaymentMethod,
)



paymentsRouter.get(
  '/listUserPaymentMethodHistory',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  PaymentController.listUserPaymentMethodHistory,

)




module.exports = paymentsRouter;
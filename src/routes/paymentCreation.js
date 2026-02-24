const express = require('express');
const { PaymentController } = require('../controllers/paymentCreation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const paymentsRouter = express.Router();

const validationMiddleware = require('../middleware/validation');
const paymentValidations = require('../validations/payments');
paymentsRouter.post(
  '/createUserPayment',
  authMiddleware('create-user-payment'),
  validationMiddleware(paymentValidations.createPaymentSchema),
  PaymentController.createUserPayment
);
paymentsRouter.post(
  '/confirmUserPayment',
  authMiddleware('confirm-user-payment'),
  validationMiddleware(paymentValidations.confirmPaymentSchema),
  PaymentController.confirmUserPayment,
);

paymentsRouter.post(
  '/updateUserSubscription',
  authMiddleware('update-user-subscription'),
  validationMiddleware(paymentValidations.cancelUpdateSubscriptionSchema),
  PaymentController.updatePayment,
);

paymentsRouter.put(
  '/cancelSubscriptionSchedule',
  authMiddleware('subscription:cancel_schedule'),
  validationMiddleware(paymentValidations.cancelUpdateSubscriptionSchema),
  PaymentController.cancelSubscriptionSchedule,
);

paymentsRouter.put(
  '/cancelSubscription',
  authMiddleware('subscription:cancel'),
  validationMiddleware(paymentValidations.cancelUpdateSubscriptionSchema),
  PaymentController.cancelSubscription,
);


paymentsRouter.post(
  '/cancelSubscription',
  authMiddleware('subscription:cancel'),
  validationMiddleware(paymentValidations.cancelUpdateSubscriptionSchema),
  PaymentController.cancelSubscription,
);

paymentsRouter.get(
  '/listUserPaymentHistory',
  authMiddleware('subscription:list_user_payment_history'),
  PaymentController.listUserPaymentHistory,

)

paymentsRouter.post(
  '/addUserPaymentMethod',
  authMiddleware('subscription:add_payment_method'),
  validationMiddleware(paymentValidations.addUserPaymentMethodSchema),
  PaymentController.addUserPaymentMethod,
)

paymentsRouter.put(
  '/updateUserPaymentMethod',
  authMiddleware('subscription:update_payment_method'),
  validationMiddleware(paymentValidations.removeUpdatePaymentMethodSchema),
  PaymentController.updateUserPaymentMethod,
)
paymentsRouter.delete(
  '/removeUserPaymentMethod',
  authMiddleware('subscription:delete_payment_method'),
  validationMiddleware(paymentValidations.removeUpdatePaymentMethodSchema),
  PaymentController.removeUserPaymentMethod,
)

paymentsRouter.get(
  '/listUserPaymentMethodHistory',
  authMiddleware('subscription:list_user_payment_method_history'),
  PaymentController.listUserPaymentMethodHistory,
)

module.exports = paymentsRouter;
const express = require('express');
const { SubscriptionController } = require('../controllers/subscriptions');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const validationMiddleware = require('../middleware/validation');
const subscriptionsRouter = express.Router();
const subscriptionValidation = require('../validations/subscription');

subscriptionsRouter.get(
  '/listSubscriptions',
  authMiddleware([CONSTANTS.USER]),
  SubscriptionController.listSubscriptions,
);

subscriptionsRouter.post(
  '/receipt/validate',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(subscriptionValidation.validateReceipt),
  SubscriptionController.validateReceipt,
);

module.exports = subscriptionsRouter;
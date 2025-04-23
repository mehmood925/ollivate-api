const express = require('express');
const { SubscriptionController } = require('../controllers/subscriptions');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const validationMiddleware = require('../middleware/validation');
const subscriptionsRouter = express.Router();
const subscriptionValidation = require('../validations/subscription');

subscriptionsRouter.get(
  '/listSubscriptions',
  authMiddleware('list-subscription'),
  SubscriptionController.listSubscriptions,
);

subscriptionsRouter.post(
  '/receipt/validate',
  authMiddleware('subscription:receipt_validation'),
  validationMiddleware(subscriptionValidation.validateReceipt),
  SubscriptionController.validateReceipt,
);

module.exports = subscriptionsRouter;
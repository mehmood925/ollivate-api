const express = require('express');
const { SubscriptionController } = require('../controllers/subscriptions');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const subscriptionsRouter = express.Router();
subscriptionsRouter.get(
  '/listSubscriptions',
  authMiddleware([CONSTANTS.USER]),
  SubscriptionController.listSubscriptions,
);
module.exports = subscriptionsRouter;
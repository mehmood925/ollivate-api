const express = require('express');
const bodyParser = require('body-parser');
const { WebhookController } = require('../controllers/webhookController');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

const webhookRouter = express.Router();
// webhookRouter.use(bodyParser.raw({ type: 'application/json' }));


// webhookRouter.post(
//   '/trigger',
//   //express.raw({ type: 'application/json' }), // Use raw body parser for Stripe
//   WebhookController.handleStripeWebhook
// );
  
webhookRouter.post(
  '/apple-iap-notifications',
  WebhookController.handleAppleIAPNotifications
);

module.exports = webhookRouter;
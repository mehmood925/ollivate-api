const express = require('express');
const { FcmController } = require('../controllers/fcm');
const validationMiddleware = require('../middleware/validation');
const fcmValidations = require('../validations/fcm');

const router = express.Router();

router.post(
  '/sendPushNotification',
  validationMiddleware(fcmValidations.sendPushNotification),
  FcmController.sendPushNotification,
);

module.exports = router;

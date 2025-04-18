const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const { OfferCodeController } = require('../controllers/offerCode');
const validationMiddleware = require('../middleware/validation');
const redeemCodeValidation = require('../validations/redeemCode');
const { CONSTANTS } = require('../constant/constant');

const router = express.Router();
router.get(
  '/:code/:platform',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(redeemCodeValidation.validateOfferCode, true),
  OfferCodeController.validateOfferCode,
);

module.exports = router;
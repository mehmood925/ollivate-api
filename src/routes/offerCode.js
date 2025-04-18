const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const { OfferCodeController } = require('../controllers/offerCode');
const validationMiddleware = require('../middleware/validation');
const redeemCodeValidation = require('../validations/redeemCode');

const router = express.Router();
router.get(
  '/:code/:subscription/:platform',
  authMiddleware('offer_code:validate'),
  validationMiddleware(redeemCodeValidation.validateOfferCode, true),
  OfferCodeController.validateOfferCode,
);

module.exports = router;
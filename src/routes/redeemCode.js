const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const { RedeemCodeController } = require('../controllers/redeemCode');
const validationMiddleware = require('../middleware/validation');
const redeemCodeValidation = require('../validations/redeemCode');

const router = express.Router();
router.get(
  '/:code/:subscription',
  authMiddleware('redeem_code:validate'),
  validationMiddleware(redeemCodeValidation.validateRedeemCode, true),
  RedeemCodeController.validateRedeemCode,
);

module.exports = router;
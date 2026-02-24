const Joi = require('joi');
const { safeString } = require('./customValidation');
const { CONSTANTS } = require('../constant/constant');

module.exports.validateOfferCode = Joi.object({
    code: safeString.string().min(1).required(),
    subscription: safeString.string().min(1).required(),
    platform: safeString.string().valid(CONSTANTS.IN_APP_PURCHASE_PLATFORMS.IOS, CONSTANTS.IN_APP_PURCHASE_PLATFORMS.ANDROID, CONSTANTS.IN_APP_PURCHASE_PLATFORMS.STRIPE).required(),
});
const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.validateReceipt = Joi.object({
    platform: safeString.string().valid('ios', 'android').required(),
    productId:  safeString.string(),
    receipt: safeString.string().required()
});
const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.validateReceipt = Joi.object({
  platform: safeString
    .string()
    .htmlStrip()
    .withoutBraces()
    .withoutEquals()
    .valid('ios', 'android')
    .required(),
  productId: safeString
    .string()
    .htmlStrip()
    .withoutBraces()
    .withoutEquals()
    .min(1)
    .required(),
  receipt: safeString.string().htmlStrip().withoutBraces().required(),
});


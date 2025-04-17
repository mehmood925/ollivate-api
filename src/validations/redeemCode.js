const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.validateRedeemCode = Joi.object({
    code: safeString.string().min(1).required(),
    subscription: Joi.number().min(1).required(),
});
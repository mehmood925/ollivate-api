const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.refreshToken = Joi.object({
  refresh_token: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(100000)
    .required(),
});

const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.createDomain = Joi.object({
  name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .required(),
  url: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(2000)
    .required(),
});

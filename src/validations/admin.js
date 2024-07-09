const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.login = Joi.object({
  email: Joi.string()
    .max(324)
    .trim()
    .regex(/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/)
    .required(),
  password: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(8)
    .max(16)
    .required(),
});

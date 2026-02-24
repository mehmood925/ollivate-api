const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.saveSchool = Joi.object({
  name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .withoutBraces()
    .max(255)
    .required(),
});

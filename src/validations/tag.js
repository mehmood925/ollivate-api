const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.listConsoleDomains = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(1000).required(),
  filters: Joi.object({
    name: safeString
      .string()
      .htmlStrip()
      .withoutEquals()
      .trim()
      .allow(null)
      .required(),
    status: Joi.string().valid('active', 'inactive').allow(null).required(),
    createdBy: Joi.number().integer().allow(null).required(),
    fromDate: Joi.date().iso().allow(null).required(),
    toDate: Joi.date().iso().allow(null).required(),
  }).required(),
});

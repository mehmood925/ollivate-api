const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.questionStatistics = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(30).required(),
  filters: Joi.object({
    name: safeString
      .string()
      .htmlStrip()
      // .withoutEquals()
      // .withoutBraces()
      .trim()
      .max(100000)
      .allow(null)
      .required(),
    flagged: Joi.boolean()
      .allow(null)
      .required(),
    categoryId: Joi.array()
      .items(Joi.number().integer().max(10000000).required())
      .allow(null)
      .required(),
    sortBy: Joi.string()
      .valid(
        'maximum_correct_answers',
        'maximum_incorrect_answers',
        'minimum_correct_answers',
        'minimum_incorrect_answers',
      )
      .required(),
    sortByTime: Joi.string().valid('maximum', 'minimum').allow(null).required(),
  }).required(),
});

module.exports.dropdownCategories = Joi.object({
  page: Joi.number().min(1).max(100).required(),
  limit: Joi.number().min(1).max(100).required(),
});

module.exports.userBreakdown = Joi.object({
  role: Joi.string().valid('srna', 'crna').required(),
});

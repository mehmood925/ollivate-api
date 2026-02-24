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
    role: Joi.string().valid('srna', 'crna').required(),
  }).required(),
});

module.exports.dropdownCategories = Joi.object({
  page: Joi.number().min(1).max(100).required(),
  limit: Joi.number().min(1).max(100).required(),
});

module.exports.questionStats = Joi.object({
  role: Joi.string().valid('srna', 'crna').required(),
  domainId: Joi.number().min(1).max(1000000),
  categoryId: Joi.number().min(1).max(1000000),
}).custom((value, helpers) => {
  const { role, domainId, categoryId } = value;
  if (role === 'srna') {
    if (categoryId) {
      return helpers.message('"categoryId" is not allowed when role is srna');
    }
  }

  if (role === 'crna') {
    if (domainId) {
      return helpers.message('"domainId" is not allowed when role is crna');
    }
  }
  return value;
});

module.exports.userBreakdown = Joi.object({
  role: Joi.string().valid('srna', 'crna').required(),
});
const Joi = require('joi');

module.exports.createExamSchema = Joi.object({
  title: Joi.string().min(1).required(),
  isGameMode: Joi.boolean().required(),
  questionCount: Joi.alternatives().conditional('preExamId', {
    is: Joi.number().min(1),
    then: Joi.forbidden().messages({
      'any.unknown': `"questionCount" is not allowed when "preExamId" is provided`
    }),
    otherwise: Joi.number().min(1).required()
  }),
  starred: mustBeValue('preExamId', false, 'starred', `"starred" must be false when "preExamId" is provided`),
  notes: mustBeValue('preExamId', false, 'notes', `"notes" must be false when "preExamId" is provided`),

  topics: Joi.when('preExamId', {
    is: Joi.number().min(1),
    then: Joi.array().length(0).required().messages({
      'array.length': `"topics" must be an empty array when "preExamId" is provided`
    }),
    otherwise: Joi.array().items(
      Joi.number().min(1).required()
    ).required()
  }),
  timer: Joi.number().valid(60, 75, 90).allow(null).required(),
  preExamId: Joi.number().min(1).allow(null)
});

module.exports.ListExamsSchema = Joi.object({
  isGameMode: Joi.array().items(Joi.boolean().required()).required(),
  status: Joi.array()
    .items(Joi.string().valid('open', 'inprogress', 'complete').required())
    .allow(null)
    .required(),
  title: Joi.array().items(Joi.string().required()).allow(null).required(),
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(100).required(),
});

module.exports.getExamById = Joi.object({
  examId: Joi.number().min(1).max(100000000).required(),
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(100).required(),
});

module.exports.examSummary = Joi.object({
  examId: Joi.number().min(1).max(100000000).required(),
});

module.exports.retakeExam = Joi.object({
  examId: Joi.number().min(1).max(100000000).required(),
});

module.exports.deleteExam = Joi.object({
  examId: Joi.number().min(1).max(100000000).required(),
});

module.exports.listPreExamsSchema = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(100).required(),
});

function mustBeValue(dependentKey, expectedValue, field, message = null) {
  return Joi.when(dependentKey, {
    is: expectedValue,
    then: Joi.valid(expectedValue).messages({
      'any.only': message || `"${field}" must be ${expectedValue} when "${dependentKey}" is ${expectedValue}`
    }),
    otherwise: Joi.boolean().required()
  });
}


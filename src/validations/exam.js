const Joi = require('joi');
const { safeString } = require('./customValidation');
const { CONSTANTS } = require('../constant/constant');

module.exports.createExamSchema = Joi.object({
  title: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .withoutBraces()
    .required(),
  isGameMode: Joi.boolean().required(),
  questionCount: Joi.when('preExamId', {
    is: Joi.number().min(1).required(),
    then: Joi.forbidden().messages({
      'any.unknown': `"questionCount" is not allowed when "preExamId" is provided`,
    }),
    otherwise: Joi.number().min(1).required().messages({
      'any.required': `"questionCount" is required when "preExamId" is not provided`,
    }),
  }),
  starred: Joi.alternatives().conditional('preExamId', {
    is: Joi.number().min(1).required(),
    then: Joi.valid(false).messages({
      'any.only': `"starred" must be false when "preExamId" is provided`,
    }),
    otherwise: Joi.boolean().required(),
  }),
  notes: Joi.alternatives().conditional('preExamId', {
    is: Joi.number().min(1).required(),
    then: Joi.valid(false).messages({
      'any.only': `"notes" must be false when "preExamId" is provided`,
    }),
    otherwise: Joi.boolean().required(),
  }),

  topics: Joi.when('preExamId', {
    is: Joi.number().min(1).required(),
    then: Joi.array().length(0).required().messages({
      'array.length': `"topics" must be an empty array when "preExamId" is provided`,
    }),
    otherwise: Joi.array().items(Joi.number().min(1).required()).required(),
  }),
  timer: Joi.number().valid(60, 75, 90).allow(null).required(),
  preExamId: Joi.number().min(1).allow(null),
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
  page: Joi.number().min(1).max(1000),
  limit: Joi.number().min(1).max(100),
  type: safeString.string().valid(CONSTANTS.PRE_EXAM_TYPE.NCE, CONSTANTS.PRE_EXAM_TYPE.SEE).required()
});

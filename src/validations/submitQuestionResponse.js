const Joi = require('joi');

module.exports.submitQuestionResponse = Joi.object({
  question: Joi.object({
    levelId: Joi.number().integer().required(),
    lessonId: Joi.number().integer().required(),
    questionId: Joi.number().integer().allow(null).required(),
    selectedOptions: Joi.array().items(Joi.number().integer()).min(1).allow(null).required(),
    questionVersion: Joi.string().valid('new', 'revised').allow(null).required(),
    timeSpent: Joi.number().integer().min(0).allow(null).required(),
    hintChecked: Joi.boolean().allow(null).required(),
  }),
});

module.exports.submitRewiewQuestion = Joi.object({
  question: Joi.object({
    levelId: Joi.number().integer().required(),
    questionId: Joi.number().integer().allow(null).required(),
    selectedOptions: Joi.array().items(Joi.number().integer()).min(1).allow(null).required(),
    timeSpent: Joi.number().integer().min(0).allow(null).required(),
    hintChecked: Joi.boolean().allow(null).required(),
  }),
});

module.exports.submitExamQuestion = Joi.object({
  question: Joi.object({
    examId: Joi.number().integer().required(),
    questionId: Joi.number().integer().allow(null).required(),
    selectedOptions: Joi.array().items(Joi.number().integer()).min(1).allow(null).required(),
    hintChecked: Joi.boolean().allow(null).required(),
  }),
});

module.exports.submitRedoQuestionResponse = Joi.object({
  question: Joi.object({
    levelId: Joi.number().integer().required(),
    // lessonId: Joi.number().integer().required(),
    questionId: Joi.number().integer().allow(null).required(),
    selectedOptions: Joi.array().items(Joi.number().integer()).min(1).allow(null).required(),
    // questionVersion: Joi.string().valid('new', 'revised').allow(null).required(),
    timeSpent: Joi.number().integer().min(0).allow(null).required(),
    hintChecked: Joi.boolean().allow(null).required(),
  }),
});

module.exports.SubmitSpaceRepetitionResponse = Joi.object({
  question: Joi.object({
    questionId: Joi.number().integer().allow(null).required(),
    selectedOptions: Joi.array().items(Joi.number().integer()).min(1).allow(null).required(),
    timeSpent: Joi.number().integer().min(0).allow(null).required(),
    hintChecked: Joi.boolean().allow(null).required(),
  }),
});


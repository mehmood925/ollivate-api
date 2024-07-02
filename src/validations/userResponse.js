const Joi = require('joi');

const optionSchema = Joi.object({
  optionId: Joi.number().integer().required(),
  isCorrect: Joi.boolean().required(),
});

const questionSchema = Joi.object({
  questionId: Joi.number().integer().required(),
  parentId: Joi.number().integer().required(),
  questionType: Joi.string().valid('M.C.Q').required(),
  xpLinked: Joi.number().integer().min(0).required(),
  hintChecked: Joi.boolean().required(),
  viewCount: Joi.number().integer().min(0).required(),
  reportCount: Joi.number().integer().min(0).required(),
  timeSpent: Joi.number().integer().min(0).required(),
  options: Joi.array().items(optionSchema).min(1).required(),
});

module.exports.saveUserResponse = Joi.array()
  .items(questionSchema)
  .min(1)
  .required();

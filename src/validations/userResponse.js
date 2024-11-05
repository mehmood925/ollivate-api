const Joi = require('joi');

const optionSchema = Joi.object({
  optionIds: Joi.array().items(Joi.number().integer()).min(1).required(),
  isCorrect: Joi.boolean().required(),
});

const questionSchema = Joi.object({
  questionId: Joi.number().integer().required(),
  parentId: Joi.number().integer().required(),
  questionType: Joi.string().valid('M.C.Q').required(),
  questionVersion: Joi.string().valid('new', 'revised').required(),
  xpLinked: Joi.number().integer().min(0).required(),
  hintChecked: Joi.boolean().required(),
  reportCount: Joi.number().integer().min(0).required(),
  reason: Joi.string().max(255).allow(null).required(),
  timeSpent: Joi.number().integer().min(0).required(),
  options: Joi.array().items(optionSchema).min(1).required(),
  levelId: Joi.number().integer().required(),
  isLevelCompleted: Joi.boolean().required(),
});

module.exports.saveUserResponse = Joi.object({
  questions: Joi.array()
  .items(questionSchema)
.min(0)
  .required(),
  levelId: Joi.number().integer().required(),
  lessonId: Joi.number().integer().required()
})

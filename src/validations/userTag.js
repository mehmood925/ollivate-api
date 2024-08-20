const Joi = require('joi');

module.exports.saveUserTag = Joi.object({
  tagId: Joi.number().integer().positive().required(),
  tagType: Joi.string()
    .valid('domain', 'category', 'topic', 'level', 'lesson')
    .required(),
  parentId: Joi.number().allow(null),
  totalQuestions: Joi.number().integer().min(0).required(),
  status: Joi.string().valid('in-progress', 'completed').required(),
  onboardingStage: Joi.number().integer().optional(),
  onboardingStatus: Joi.string().valid('in-progress', 'completed').optional(),
  userAnswerCount: Joi.number().integer().min(0).optional(),
});

module.exports.saveTopicStatus = Joi.object({
  topicId: Joi.number().integer().positive().required(),
});

module.exports.saveLevelStatus = Joi.object({
  levelId: Joi.number().integer().positive().required(),
});

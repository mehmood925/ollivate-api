const Joi = require(`joi`);
const { safeString } = require('./customValidation');

module.exports.submit = Joi.object({
  tag_id: Joi.number().min(1).required(),
  form: Joi.object({
    question_id: Joi.number().min(1).required(),
    feedback: safeString.string().htmlStrip().required(),
  }).required(),
});

module.exports.getEvaluationForm = Joi.object({
  topic_id: Joi.number().min(1).required(),
  lesson_id: Joi.number().min(1).required(),
});

module.exports.submitQuestion = Joi.object({
  question_id: Joi.number().min(1).required(),
  topic_id: Joi.number().min(1).required(),
  lesson_id: Joi.number().min(1).required(),
  level_id: Joi.number().min(1).required(),
  feedback: safeString.string().htmlStrip().required(),
  is_last_question: Joi.boolean().required(),
});

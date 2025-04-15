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
});

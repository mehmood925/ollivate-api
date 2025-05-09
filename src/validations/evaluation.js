const Joi = require(`joi`);
const { safeString } = require('./customValidation');

module.exports.submit = Joi.object({
  lesson_id: Joi.number().min(1).required(),
  level_id: Joi.number().min(1).required(),
});

module.exports.getEvaluationForm = Joi.object({
  topic_id: Joi.number().min(1).required(),
  lesson_id: Joi.number().min(1).optional(),
});

module.exports.submitQuestion = Joi.object({
  isOnlyAanaSubmission: Joi.boolean().default(false),
  topic_id: Joi.number().min(1).required(),
  lesson_id: Joi.number().min(1).optional(),
  level_id: Joi.number().min(1).optional(),
  question_id: Joi.any().when('isOnlyAanaSubmission', {
    is: true,
    then: Joi.forbidden(),
    otherwise: Joi.number().min(1).required(),
  }),

  feedback: Joi.any().when('isOnlyAanaSubmission', {
    is: true,
    then: Joi.forbidden(),
    otherwise: safeString
      .string()
      .htmlStrip()
      .withoutEquals()
      .withoutBraces()
      .required(),
  }),

  is_last_question: Joi.any().when('isOnlyAanaSubmission', {
    is: true,
    then: Joi.forbidden(),
    otherwise: Joi.boolean().withoutEquals()
    .withoutBraces().required(),
  }),
});

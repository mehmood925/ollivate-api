const Joi = require(`joi`);
const { safeString } = require('./customValidation');

module.exports.validateAanaMember = Joi.object({
    aanaMemberID: Joi.number().min(1).required(),
    lastName: safeString
      .string()
      .htmlStrip()
      .withoutEquals()
      .withoutBraces()
      .trim()
      .min(2)
      .max(80)
      .required(),
  });
  
  module.exports.submitCeCredits = Joi.object({
    aanaMemberID: Joi.number().integer().min(1).required(),
    aanaCourseID: Joi.number().integer().min(1).required(),
    aanaClassID: Joi.number().integer().min(1).required(),
    apRecordID: Joi.number().integer().min(1).required(),
    beginDate: Joi.date().iso().required(),
    earnedDate: Joi.date()
      .iso()
      .max('now')
      .greater(Joi.ref('beginDate'))
      .required()
      .messages({ 'date.greater': 'Earned Date must be after Begin Date' }),
  
    ceCreditsEarned: Joi.number()
      .precision(2)
      .positive()
      .multiple(0.25)
      .required(),
    pharmacologyCreditsEarned: Joi.number()
      .precision(2)
      .min(0)
      .multiple(0.25)
      .max(Joi.ref('ceCreditsEarned'))
      .required()
      .messages({
        'number.max': 'Pharmacology Credits cannot exceed total CE Credits',
      }),
  
    painCreditsEarned: Joi.number()
      .precision(2)
      .min(0)
      .multiple(0.25)
      .max(Joi.ref('ceCreditsEarned'))
      .required()
      .messages({ 'number.max': 'Pain Credits cannot exceed total CE Credits' }),
  });

module.exports.aanaCertificate = Joi.object({
  topic_id: Joi.number().min(1).required()
});
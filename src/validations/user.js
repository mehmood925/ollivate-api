const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.register = Joi.object({
  first_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .required(),
  last_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .required(),
  display_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .required(),
  email: Joi.string()
    .max(324)
    .trim()
    .regex(/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/)
    .required(),
  password: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(8)
    .max(16)
    .required(),
  terms_and_conditions_accepted: Joi.boolean().required(),
  registration_code: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .required(),
});

module.exports.login = Joi.object({
  email: Joi.string()
    .max(324)
    .trim()
    .regex(/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/)
    .required(),
  password: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(8)
    .max(16)
    .required(),
});

module.exports.updatePassword = Joi.object({
  password: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(8)
    .max(16)
    .required(),
  newPassword: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(8)
    .max(16)
    .required(),
});

module.exports.updateProfile = Joi.object({
  first_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .required(),
  last_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .required(),
  display_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .required(),
  email_notifications: Joi.boolean().required(),
});

module.exports.forgetPassword = Joi.object({
  email: Joi.string()
    .max(324)
    .trim()
    .regex(/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/)
    .required(),
});

module.exports.verifyForgetPasswordCode = Joi.object({
  email: Joi.string()
    .max(324)
    .trim()
    .regex(/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/)
    .required(),
  code: Joi.string().max(4).required(),
});

module.exports.resetPassword = Joi.object({
  password: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(8)
    .max(16)
    .required(),
  email: Joi.string()
    .max(324)
    .trim()
    .regex(/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/)
    .required(),
});

module.exports.listAllAdmins = Joi.object({
  page: Joi.number().min(1).max(10000).required(),
  limit: Joi.number().min(1).max(10000).required(),
});

module.exports.listConsoleUsers = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(1000).required(),
  filters: Joi.object({
    name: Joi.array()
      .items(
        safeString
          .string()
          .htmlStrip()
          .withoutEquals()
          .trim()
          .max(80)
          .required(),
      )
      .allow(null)
      .required(),
    isActive: Joi.array()
      .items(Joi.string().valid(true, false).required())
      .allow(null)
      .required(),
    role: Joi.array()
      .items(Joi.string().valid('user', 'admin').required())
      .allow(null)
      .required(),
    fromDate: Joi.date().iso().allow(null).required(),
    toDate: Joi.date().iso().allow(null).required(),
  }).required(),
});

module.exports.updateUser = Joi.object({
  displayName: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .allow(null)
    .required(),
  userId: Joi.number().min(1).max(100000).required(),
  isActive: Joi.string().valid(true, false).allow(null).required(),
  role: Joi.string().valid('user', 'admin').allow(null).required(),
  firstName: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .allow(null)
    .required(),
  lastName: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .allow(null)
    .required(),
});

module.exports.validateAanaMember = Joi.object({
  aanaMemberID: Joi.number().min(1).max(10000000).required(),
  lastName: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(2)
    .max(80)
    .required(),
});

module.exports.submitCeCredits = Joi.object({
  aanaMemberID: Joi.number().integer().min(1).max(10_000_000).required(),
  aanaCourseID: Joi.number().integer().min(1).max(10_000_000).required(),
  aanaClassID: Joi.number().integer().min(1).max(10_000_000).required(),
  apRecordID: Joi.number().integer().min(1).max(10_000_000).required(),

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

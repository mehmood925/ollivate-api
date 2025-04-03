const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.register = Joi.object({
  first_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(2)
    .max(80)
    .required(),
  last_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(2)
    .max(80)
    .required(),
  display_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(2)
    .max(80)
    .required(),
  email: Joi.string()
    .max(324)
    .trim()
    .regex(/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/)
    .message('Please provide a valid email address')
    .required(),
  password: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(8)
    .max(64)
    .required(),
  terms_and_conditions_accepted: Joi.boolean().valid(true).required(),
  role_id: Joi
    .number()
    .strict()
    .min(1)
    .required(),
  timezone: Joi.string().required(),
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
    .max(64)
    .required(),
});

module.exports.updatePassword = Joi.object({
  password: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(8)
    .max(64)
    .required(),
  newPassword: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(8)
    .max(64)
    .required(),
});

module.exports.updateProfile = Joi.object({
  first_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(2)
    .max(80)
    .required(),
  last_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(2)
    .max(80)
    .required(),
  display_name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(2)
    .max(80)
    .required(),
  email_notifications: Joi.boolean().required(),
  school_id: Joi.alternatives(Joi.number(), Joi.string()).allow(null),
  graduation_year: Joi.alternatives(Joi.number(), Joi.string()).allow(null),
  state: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(3)
    .max(80)
    .allow(null),
  phone: Joi.string()
    .pattern(/^\+([1-9]{1}[0-9]{0,2})\d{6,14}$/)
    .messages({
      'string.pattern.base': 'Invalid phone number',
      // 'Phone number must be in international format, starting with + and followed by the country code and subscriber number.',
    })
    .allow(''),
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
    .max(64)
    .required(),
  email: Joi.string()
    .max(324)
    .trim()
    .regex(/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/)
    .required(),
});

module.exports.listAllAdmins = Joi.object({
  page: Joi.number().min(1).max(10000).required(),
  limit: Joi.number().min(1).max(100).required(),
});

module.exports.verifyEmail = Joi.object({
  email: safeString.string()
    .max(324)
    .trim()
    .email()
    .required(),
  code: Joi.string().min(4).max(4).required(),
});

module.exports.listConsoleUsers = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(100).required(),
  filters: Joi.object({
    name: Joi.array()
      .items(
        safeString
          .string()
          .htmlStrip()
          .withoutEquals()
          .withoutBraces()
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
    .min(2)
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
    .min(2)
    .max(80)
    .allow(null)
    .required(),
  lastName: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .min(2)
    .max(80)
    .allow(null)
    .required(),
});

module.exports.assignRewards = Joi.object({
  questId: Joi.number().min(1).max(10000).required(),
  stageId: Joi.number().min(1).max(10000).required(),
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

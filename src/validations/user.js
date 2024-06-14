const Joi = require('joi');

module.exports.register = Joi.object({
  first_name: Joi.string().required(),
  last_name: Joi.string().required(),
  display_name: Joi.string().required(),
  email: Joi.string().required(),
  password: Joi.string().required(),
  terms_and_conditions_accepted: Joi.boolean().required(),
  onboarding_status: Joi.string().required(),
});

module.exports.login = Joi.object({
  email: Joi.string().required(),
  password: Joi.string().required(),
});

module.exports.updatePassword = Joi.object({
  password: Joi.string().required(),
  newPassword: Joi.string().required(),
});

module.exports.forgetPassword = Joi.object({
  email: Joi.string().required(),
});

module.exports.resetPassword = Joi.object({
  password: Joi.string().required(),
  token: Joi.string().required(),
});

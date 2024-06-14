const Joi = require('joi');

module.exports.refreshToken = Joi.object({
  refresh_token: Joi.string().required(),
});

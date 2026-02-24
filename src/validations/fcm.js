const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.sendPushNotification = Joi.object({
  data: Joi.object().required(),
  apiKey: Joi.string().max(10).required(),
  message: safeString.string().htmlStrip().max(5000).required(),
  title: safeString.string().htmlStrip().max(500).required(),
  tokens: Joi.array().items(Joi.string().max(1000).trim()).required(),
});
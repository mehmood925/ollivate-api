const Joi = require('joi');

const createPaymentSchema = Joi.object({
  email: Joi.string().email().required(),
  name: Joi.string().min(1).required(),
  payment_method_id: Joi.string().min(1).required(),
  meta_data: Joi.object({
    card_type: Joi.string().min(1).required(),
    card: Joi.string().min(1).required(),
    card_last4: Joi.string().length(4).pattern(/^\d+$/).required(),
    exp_month: Joi.number().min(1).max(12).required(),
    exp_year: Joi.number().min(new Date().getFullYear()).required(),
  }).required(),
  price_id: Joi.string().min(1).required(),
  product_id: Joi.string().min(1).required(),
  subscription_id: Joi.number().required(),
});

const confirmPaymentSchema = Joi.object({
  confirmation_id: Joi.string().min(1).required(),
});

module.exports = {
  createPaymentSchema,
  confirmPaymentSchema
};

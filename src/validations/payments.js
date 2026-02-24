const Joi = require('joi');
const { safeString } = require('./customValidation');

const createPaymentSchema = Joi.object({
  payment_method_id: safeString.string()
    .htmlStrip()
    .withoutBraces()
    .withoutEquals()
    .required(),

  promo_code: safeString.string()
    .htmlStrip()
    .withoutBraces()
    .withoutEquals()
    .allow('')
    .optional(),

  isTrial: Joi.boolean().default(false),

  meta_data: Joi.object({
    card_type: safeString.string()
      .htmlStrip()
      .withoutBraces()
      .withoutEquals()
      .required(),

    card: safeString.string()
      .htmlStrip()
      .withoutBraces()
      .withoutEquals()
      .required(),

    card_last4: safeString.string()
      .htmlStrip()
      .withoutBraces()
      .withoutEquals()
      .length(4)
      .pattern(/^\d+$/)
      .required(),

    exp_month: Joi.number().min(1).max(12).required(),

    exp_year: Joi.number().min(new Date().getFullYear()).required(),

    type: safeString.string()
      .htmlStrip()
      .withoutBraces()
      .withoutEquals()
      .required(),
  }).required(),

  price_id: safeString.string()
    .htmlStrip()
    .withoutBraces()
    .withoutEquals()
    .required(),

  product_id: safeString.string()
    .htmlStrip()
    .withoutBraces()
    .withoutEquals()
    .required(),

  subscription_id: Joi.number().required(),
});


const confirmPaymentSchema = Joi.object({
  confirmation_id: safeString.string()
    .htmlStrip()
    .withoutBraces()
    .withoutEquals()
    .required(),
});

const removeUpdatePaymentMethodSchema = Joi.object({
  card_last4: safeString.string()
    .htmlStrip()
    .withoutBraces()
    .withoutEquals()
    .length(4)
    .pattern(/^\d+$/)
    .required()
    .label('Card Last 4'),

  stripe_payment_method_id: safeString.string()
    .htmlStrip()
    .withoutBraces()
    .withoutEquals()
    .required()
    .label('Stripe Payment Method ID'),
});


const addUserPaymentMethodSchema = Joi.object({
  payment_method_id: safeString.string()
    .htmlStrip()
    .withoutBraces()
    .withoutEquals()
    .required()
    .label('Payment Method ID'),

  meta_data: Joi.object({
    card: safeString.string()
      .htmlStrip()
      .withoutBraces()
      .withoutEquals()
      .required()
      .label('Card Brand'),

    card_last4: safeString.string()
      .htmlStrip()
      .withoutBraces()
      .withoutEquals()
      .length(4)
      .pattern(/^\d+$/)
      .required()
      .label('Card Last 4'),

    card_type: safeString.string()
      .htmlStrip()
      .withoutBraces()
      .withoutEquals()
      .required()
      .label('Card Type'),

    exp_month: Joi.number()
      .integer()
      .min(1)
      .max(12)
      .required()
      .label('Expiration Month'),

    exp_year: Joi.number()
      .integer()
      .min(new Date().getFullYear())
      .required()
      .label('Expiration Year'),

    type: safeString.string()
      .htmlStrip()
      .withoutBraces()
      .withoutEquals()
      .required()
      .label('Payment Type')
  }).required()
});

const cancelUpdateSubscriptionSchema = Joi.object({
  subscription_id: Joi.number()
    .integer()
    .positive()
    .required()
    .label('Subscription ID'),

    isTrial: Joi.boolean().default(false)
});



module.exports = {
  createPaymentSchema,
  confirmPaymentSchema,
  removeUpdatePaymentMethodSchema,
  addUserPaymentMethodSchema,
  cancelUpdateSubscriptionSchema
};

const Joi = require('joi');
const { safeString } = require('./customValidation');

const createPackageSchema = Joi.object({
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

  meta_data: Joi.object({
    card_type: safeString.string()
      .htmlStrip()
      .withoutBraces()
      .withoutEquals()
      .required(),

    card: safeString .string()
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
    .required()
});

module.exports = {
  createPackageSchema,
};

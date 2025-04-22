const { CONSTANTS } = require("../../constant/constant");

exports.couponAndPromotion = [
  {
    subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER,
    code: "MYA10MONTH",
    discount_type: "percentage",
    discount_value: CONSTANTS.DISCOUNT_PRICE,
    duration: "repeating",
    duration_in_months: 12,
    max_redemptions: 500,
    valid_from: new Date(), // Promo starts now (timestamp)
    valid_until: new Date(Date.now() + 5 * 30 * 24 * 60 * 60 * 1000), // Valid until 5 months (timestamp)
    stripe_only: true
  },
  {
    subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER_SAVER,
    code: "MYA10YEAR",
    discount_type: "percentage",
    discount_value: CONSTANTS.DISCOUNT_PRICE,
    duration: "repeating",
    duration_in_months: 12,
    max_redemptions: 500,
    valid_from: new Date(), // Promo starts now (timestamp)
    valid_until: new Date(Date.now() + 5 * 30 * 24 * 60 * 60 * 1000), // Valid until 5 months (timestamp)
    stripe_only: true
  },
];

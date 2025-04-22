const { CONSTANTS } = require("../../constant/constant");

function getDateOnly(daysToAdd) {
  const date = new Date();
  date.setDate(date.getDate() + daysToAdd);
  date.setHours(0, 0, 0, 0); 
  return date;
}


exports.couponAndPromotion = [
  {
    subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER,
    code: "MYA10MONTH",
    discount_type: "percentage",
    discount_value: CONSTANTS.DISCOUNT_PRICE,
    duration: "repeating",
    duration_in_months: 12,
    max_redemptions: 3000,
    valid_from: new Date(), // Promo starts now (timestamp)
    valid_until: getDateOnly(90), // Valid until 90 days (date only)
    stripe_only: true
  },
  {
    subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER_SAVER,
    code: "MYA10YEAR",
    discount_type: "percentage",
    discount_value: CONSTANTS.DISCOUNT_PRICE,
    duration: "repeating",
    duration_in_months: 12,
    max_redemptions: 3000,
    valid_from: new Date(), // Promo starts now (timestamp)
    valid_until: getDateOnly(120), // Valid until 120 days (date only)
    stripe_only: true
  },
];
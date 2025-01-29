const plans = [
    {
      "subscription_id": 1,
      "name": "Free Plan",
      "duration_days": null,
      "price": 0.0,
      "stripe_product_id": process.env.STRIPE_PRODUCT_FREE_PLAN,
    },
    {
      "subscription_id": 2,
      "name": "Monthly Base Plan",
      "duration_days": 30,
      "price": 17.99,
      "stripe_product_id": process.env.STRIPE_PRODUCT_MONTHLY_BASE_PLAN,
    },
    {
      "subscription_id": 2,
      "name": "Yearly Base Plan",
      "duration_days": 365,
      "price": 149.99,
      "stripe_product_id": process.env.STRIPE_PRODUCT_YEARLY_BASE_PLAN,
    },
  ];
  
  module.exports = { plans };
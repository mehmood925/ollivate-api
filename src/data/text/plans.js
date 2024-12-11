const plans = [
    {
      "subscription_id": 1,
      "name": "Free Plan",
      "duration_days": null,
      "price": 0.0,
      "stripe_product_id": "prod_RNY0AioICra3xy",
    },
    {
      "subscription_id": 2,
      "name": "Monthly Base Plan",
      "duration_days": 30,
      "price": 17.99,
      "stripe_product_id": "prod_RNW8wxtep3cfiH",
    },
    {
      "subscription_id": 2,
      "name": "Yearly Base Plan",
      "duration_days": 365,
      "price": 149.99,
      "stripe_product_id": "prod_RNWAcyFtPY4qVS",
    },
  ];
  
  module.exports = { plans };
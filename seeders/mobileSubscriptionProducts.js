const { iosProducts } = require('../src/data/text/mobileSubscriptionProducts');

const mobileSubscriptionsProducts = async (params) => {
  try {
    const { client } = params;

    for (const product of iosProducts) {
      try {
        const query = `UPDATE subscription SET ios_subs_id = $1, ios_plan_id=$1, price=$3, plan_title=$4 WHERE sub_title = $2`;
        await client.query(query, [product.ios_subs_id, product.product_name, product.price, product.plan]);
      } catch (error) {
        console.error(`Error Seeding ios product ${product.product_name}:`, error);
      }
      
    }
  } catch (error) {
    console.error(error);
  }
};

module.exports = { mobileSubscriptionsProducts };

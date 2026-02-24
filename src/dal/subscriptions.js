const pool = require('../utils/database');
class SubscriptionDal {
  static async listSubscriptionsWithUser({ user_id }) {
    const { id } = user_id;
    const subscriptionsQuery = `
      SELECT 
        id, 
        sub_title, 
        plan_title, 
        price, 
        currency, 
        stripe_product_id, 
        stripe_price_id, 
        features,
        android_subs_id,
        ios_subs_id,
        stripe_trial_period_value,
        apple_trial_period_value,
        android_trial_period_value,
        trial_period_unit,
        created_at, 
        updated_at
      FROM 
        public.subscription 
      ORDER BY subscription_order ASC;`;
    
    const userSubscriptionQuery = `
      SELECT 
        us.*, 
        s.plan_title
      FROM 
        public.user_subscription us
      LEFT JOIN 
        public.subscription s ON us.subscription_id = s.id
      WHERE 
        us.user_id = $1;
    `;
    
    const userPremiumQuery = `
      SELECT id, is_premium, subscription_buying_platform 
      FROM public."user" 
      WHERE id = $1;
    `;
    
    const subscriptionsResult = pool.query(subscriptionsQuery);
    const userSubscriptionResult = pool.query(userSubscriptionQuery, [id]);
    const premiumResult = pool.query(userPremiumQuery, [id]);

    const [subscriptions, userSubscription, premiumUser] = await Promise.all([
      subscriptionsResult, 
      userSubscriptionResult, 
      premiumResult
    ]);

    return { subscriptions: subscriptions.rows, userSubscription: userSubscription.rows, premiumUser: premiumUser.rows[0] };
  }

  static async getSubscriptionByStripeIds({ product_id, price_id }) {
    const query = `
      SELECT 
        id, 
        sub_title, 
        plan_title, 
        price, 
        currency, 
        stripe_product_id, 
        stripe_price_id, 
        features, 
        is_active, 
        created_at, 
        updated_at
      FROM 
        public.subscription
      WHERE 
        stripe_product_id = $1 
        AND stripe_price_id = $2;
    `;

    const values = [product_id, price_id];

    try {
      const result = await pool.query(query, values);
      if (result.rows.length === 0) return null;
      return result.rows[0]; // Return the first match
    } catch (error) {
      console.error('Error fetching subscription by stripe IDs:', error);
      throw error;
    }
  }

  static async getSubscriptionById(subscriptionId) {
    const query = `
      SELECT 
        id, 
        sub_title, 
        plan_title, 
        price, 
        currency, 
        stripe_product_id, 
        stripe_price_id, 
        features, 
        is_active, 
        created_at, 
        updated_at
      FROM 
        public.subscription
      WHERE 
        id = $1;
    `;

    const values = [subscriptionId];

    try {
      const result = await pool.query(query, values);
      if (result.rows.length === 0) return null;
      return result.rows[0];
    } catch (error) {
      console.error('Error fetching subscription by stripe IDs:', error);
      throw error;
    }
  }

  static async getByIndex(index, value, client) {
    if(!client) client = pool
    const query = `SELECT s.* from subscription s  WHERE s.${index} = $1 `;
    const result = await client.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  } 

  static async deleteById(index, client) {
    if(!client) client = pool
    const query = `Delete from "subscription" where id = $1`
    const result = await client.query(query, [index])
    if(result.rows.length === 0) return null;
    return result.rows[0];
  }

}

module.exports = { SubscriptionDal };

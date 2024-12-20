const pool = require('../utils/database');

class SubscriptionDal {
  static async listSubscriptions() {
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
        public.subscriptions;
    `;

    try {
      const result = await pool.query(query);
      if (result.rows.length === 0) return [];
      return result.rows;
    } catch (error) {
      console.error("Error fetching subscriptions:", error);
      throw error;
    }
  }
}

module.exports = { SubscriptionDal };

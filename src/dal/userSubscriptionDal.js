const pool = require('../utils/database');

class UserSubscriptionDal {
  static async createUserSubscription(data) {
    const query = `
      INSERT INTO public.user_subscription (
        user_id,
        subscription_id,
        subscription_date,
        auto_renewal_date,
        days_to_expire,
        stripe_customer_id,
        stripe_subscription_id,
        stripe_subscription_status,
        stripe_payment_intent_id,
        status,
        stripe_payment_invoice
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11
      )
      RETURNING *;
    `;

    const values = [
      data.user_id,
      data.subscription_id,
      data.subscription_date || new Date(),
      data.auto_renewal_date || null,
      data.days_to_expire || null,
      data.stripe_customer_id || null,
      data.stripe_subscription_id || null,
      data.stripe_subscription_status || null,
      data.stripe_payment_intent_id || null,
      data.status || 'inactive',
      data.stripe_payment_invoice || '',
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error("Error inserting user subscription:", error);
      throw error;
    }
  }
   static async getUserSubscriptionByIntentIdAndUserId({user_id, payment_intent_id}) {
    const query = `
      SELECT *
      FROM public.user_subscription
      WHERE user_id = $1 AND stripe_payment_intent_id = $2;
    `;

    const values = [user_id, payment_intent_id];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error("Error fetching user subscription by paymentIntent:", error);
      throw error;
    }
  }

  static async getUserSubscriptionByUserId(user_id) {
    const query = `
      SELECT *
      FROM public.user_subscription
      WHERE user_id = $1;
    `;

    const values = [user_id];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error("Error fetching user subscription:", error);
      throw error;
    }
  }


  static async updateSubscriptionStatusToActive(subscription_id) {
    const query = `
      UPDATE public.user_subscription
      SET status = 'active', stripe_subscription_status = 'active', updated_at = NOW()
      WHERE id = $1
      RETURNING *;
    `;

    const values = [subscription_id];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error("Error updating subscription status:", error);
      throw error;
    }
  }

  static async activateUserSubscription({user_id, payment_intent_id}) {
    try {
      const subscription = await this.getUserSubscriptionByIntentIdAndUserId({user_id, payment_intent_id});
      if (!subscription) {
        throw new Error("User subscription not found");
      }
      const updatedSubscription = await this.updateSubscriptionStatusToActive(subscription.id);
      return updatedSubscription;
    } catch (error) {
      console.error("Error activating user subscription:", error);
      throw error;
    }
  }
}

module.exports = { UserSubscriptionDal };

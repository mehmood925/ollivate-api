const pool = require('../utils/database');
const { getUserPermissions } = require('../utils/authorization');
const { CONSTANTS } = require('../../src/constant/constant');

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
        is_active, 
        android_subs_id,
        ios_subs_id,
        created_at, 
        updated_at
      FROM 
        public.subscription 
        order by subscription_order asc
        ;
    `;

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

    const userPremiumQuery = `SELECT id, is_premium FROM public."user" WHERE id =$1`;

    try {
      const subscriptionsPromise = pool.query(subscriptionsQuery);
      const userSubscriptionPromise = pool.query(userSubscriptionQuery, [id]);
      const userPremiumPromise = pool.query(userPremiumQuery, [id]);
      const [subscriptionsResult, userSubscriptionResult, premiumResult] =
        await Promise.all([
          subscriptionsPromise,
          userSubscriptionPromise,
          userPremiumPromise,
        ]);

      const subscriptions = subscriptionsResult.rows;
      let userSubscription = userSubscriptionResult.rows;
      let userPermissions = await getUserPermissions(id);

      const freeSubscription = subscriptions.find(
        (subscription) => subscription.id === 1,
      );

      if (freeSubscription) {
        const { features, ...freeSubscriptionWithoutFeatures } =
          freeSubscription; // Exclude features
        userSubscription.push({
          ...freeSubscriptionWithoutFeatures,
          user_id: user_id.id,
          id: 0,
        });
      }

      if (userSubscription.length > 0) {
        // Check if there are any active subscriptions in userSubscriptions
        const hasActiveSubscription = userSubscription.some(
          (userSub) => userSub.stripe_subscription_status === CONSTANTS.PAID,
        );

        subscriptions.forEach((subscription) => {
          const userSub = userSubscription.find(
            (userSub) => userSub.subscription_id === subscription.id,
          );

          // Set the subscription status based on stripe_subscription_status
          if (userSub) {
            if (userSub.stripe_subscription_status === CONSTANTS.PAID || userSub.stripe_subscription_status === CONSTANTS.BILLING_RETRY) {
              subscription.status = CONSTANTS.ACTIVE;
            } 
            else if (
              userSub.stripe_subscription_status === CONSTANTS.SCHEDULED
            ) {
              subscription.status = CONSTANTS.PENDING;
            } else {
              subscription.status = CONSTANTS.INACIVE;
            }
          } else {
            subscription.status = CONSTANTS.INACIVE;
          }

          // Here Handling free subscriptions logic
          if (subscription.sub_title.toLowerCase() === 'free') {
            // Here set the free subscription to active If there are no active subscriptions (no paid status)
            if (!hasActiveSubscription) {
              subscription.status = CONSTANTS.ACTIVE; 
            } else {
              subscription.status = CONSTANTS.INACIVE;
            }
            subscription.is_subscribed = false;
          } else {
            subscription.is_subscribed = !!userSub;
          }
        });
      } else {
        subscriptions.forEach((subscription) => {
          subscription.is_subscribed = false;
        });
      }

      const premuimUser = premiumResult.rows[0];

      return { subscriptions, userSubscription, userPermissions, premuimUser };
    } catch (error) {
      console.error(
        'Error fetching subscriptions and user subscription:',
        error,
      );
      throw error;
    }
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
}

module.exports = { SubscriptionDal };

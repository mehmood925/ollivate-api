const pool = require('../utils/database');
const { logger } = require('../utils/logger');
const { DateTime } = require('luxon');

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
        stripe_payment_invoice,
        stripe_subscription_scheduled_id,
        stripe_scheduled_start_date,
        expired_date
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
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
      data.stripe_subscription_scheduled_id || null,
      data.stripe_scheduled_start_date || null,
      data.expired_date || null,
    ];
    const result = await pool.query(query, values);
    return result.rows[0];
  }
  static async getUserSubscriptionByIntentIdAndUserId({
    user_id,
    payment_intent_id,
  }) {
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
      console.error(
        'Error fetching user subscription by paymentIntent:',
        error,
      );
      throw error;
    }
  }

  static async getUserSubscriptionSceduleByStripeScheduleAndUserId({
    user_id,
    subscription_scheduled_id,
  }) {
    const query = `
      SELECT *
      FROM public.user_subscription
      WHERE user_id = $1 AND stripe_subscription_scheduled_id = $2;
    `;

    const values = [user_id, subscription_scheduled_id];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error(
        'Error fetching user subscription by paymentIntent:',
        error,
      );
      throw error;
    }
  }

  static async getUserSubscriptionSceduleBySubscriptionAndUserId(
    { user_id, subscription_id, cancel_popup },
    isSchedule,
  ) {
    // const status = isSchedule ? 'incomplete|scheduled' : cancel_popup  ? 'inactive' : 'active';

    //Here check for paid also as user can clear that also
    const query = `
      SELECT *
      FROM public.user_subscription
      WHERE user_id = $1 AND subscription_id = $2;
    `;

    const values = [user_id, subscription_id];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error(
        'Error fetching user subscription by paymentIntent:',
        error,
      );
      throw error;
    }
  }

  static async getUserSubscriptionByUserId(user_id, stripe_subscription_id) {
    const query = `
      SELECT *
FROM public.user_subscription
WHERE user_id = $1 AND (status = 'active' OR status = 'billing-grace-period' OR status = 'trialing');

    `;

    const values = [user_id];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error fetching user subscription:', error);
      throw error;
    }
  }

  static async getUserSubscriptionByStatus(user_id, status) {
    const query = `
    SELECT *
    FROM public.user_subscription
    WHERE user_id = $1 AND status = $2;
  `;

    const values = [user_id, status];
    const result = await pool.query(query, values);
    return result.rows[0];
}

  static async getUserPremiumSubscription(user_id) {
    const query = `
    SELECT *
    FROM public.user_subscription
    WHERE user_id = $1 
    AND (stripe_subscription_status = 'paid' OR stripe_subscription_status = 'billing-grace-period');
`;

    const values = [user_id];
    const result = await pool.query(query, values);
    logger.info('QUERY RESULT:::', result.rows);
    return result.rows.length > 0;
  }

  static async getUserSubscription(user_id) {
    const query = `
      SELECT *
      FROM public.user_subscription
      WHERE user_id = $1 AND stripe_subscription_status = 'paid'
      ORDER BY 
        CASE 
          WHEN subscription_id = 2 THEN 1  -- Yearly first
          WHEN subscription_id = 3 THEN 2  -- Monthly second
          WHEN subscription_id = 1 THEN 3  -- Free last
          ELSE 4  -- In case there are any unexpected subscription_ids
        END, 
        created_at DESC;
    `;

    const values = [user_id];

    try {
      const result = await pool.query(query, values);

      // If no rows are found, return null
      if (result.rows.length === 0) {
        return null;
      }

      // Return the first row (which will be the highest priority subscription)
      return result.rows[0];
    } catch (error) {
      console.error('Error fetching user subscription:', error);
      throw error;
    }
  }

  static async updateSubscriptionStatusToActive(subscription_id) {
    const query = `
      UPDATE public.user_subscription
      SET status = 'active', updated_at = NOW()
      WHERE id = $1
      RETURNING *;
    `;

    const values = [subscription_id];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error updating subscription status:', error);
      throw error;
    }
  }

  static async updateSubscription(
    subscription_id,
    auto_renewal_date,
    days_to_expire,
    stripe_subscription_status,
    status,
  ) {
    const query = `
      UPDATE public.user_subscription
      SET status = $5, stripe_subscription_status = $4, auto_renewal_date = $2, days_to_expire = $3, updated_at = NOW()
      WHERE id = $1
      RETURNING *;
    `;

    const values = [
      subscription_id,
      auto_renewal_date,
      days_to_expire,
      stripe_subscription_status,
      status,
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error updating subscription status:', error);
      throw error;
    }
  }

  static async updateScheduledSubscriptionInvoice(
    invoice_id,
    stripe_subscription_id,
    status,
    currentPeriodEndTimestamp,
    daysToExpire,
  ) {
    const query = `
      UPDATE public.user_subscription
      SET stripe_payment_invoice = $1, stripe_subscription_status = $3,  auto_renewal_date = $4, expired_date = $4, days_to_expire = $5, updated_at = NOW()
      WHERE stripe_subscription_id = $2
      RETURNING *;
    `;

    const values = [
      invoice_id,
      stripe_subscription_id,
      status,
      currentPeriodEndTimestamp,
      daysToExpire,
    ];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async updateSubscriptionStatusToCancel(subscription_id) {
    const query = `
      UPDATE public.user_subscription
      SET status = 'cancelled', stripe_subscription_status = 'cancelled', updated_at = NOW()
      WHERE id = $1
      RETURNING *;
    `;

    const values = [subscription_id];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error updating subscription status:', error);
      throw error;
    }
  }

  static async deleteSubscription(
    subscription_id,
    stripe_subscription_id,
    stripe_subscription_scheduled_id,
  ) {
    const query = `
      DELETE FROM public.user_subscription
      WHERE id = $1 AND stripe_subscription_id = $2 OR stripe_subscription_scheduled_id = $3
      RETURNING *;
    `;

    const values = [
      subscription_id,
      stripe_subscription_id,
      stripe_subscription_scheduled_id,
    ];
    const result = await pool.query(query, values);
    return result.rows[0]; // Returns the deleted row if needed
  }

  static async deletePreviousSubscription(stripe_subscription_id) {
    const query = `
      DELETE FROM public.user_subscription
      WHERE stripe_subscription_id = $1
      RETURNING *;
    `;

    const values = [stripe_subscription_id];
    const result = await pool.query(query, values);
    return result.rows[0]; // Returns the deleted row if needed
  }

  static async deleteSubscriptionsWithoutSchedule(userId) {
    const query = `
      DELETE FROM public.user_subscription
      WHERE stripe_subscription_scheduled_id IS NULL
      AND user_id = $1
      RETURNING *;
    `;

    const values = [userId];
    const result = await pool.query(query, values);
    return result.rows; // Returns deleted rows if needed
  }

  static async activateUserSubscription({ user_id, payment_intent_id }) {
    try {
      const subscription = await this.getUserSubscriptionByIntentIdAndUserId({
        user_id,
        payment_intent_id,
      });
      if (!subscription) {
        throw new Error('User subscription not found');
      }
      const updatedSubscription = await this.updateSubscriptionStatusToActive(
        subscription.id,
      );
      return updatedSubscription;
    } catch (error) {
      console.error('Error activating user subscription:', error);
      throw error;
    }
  }

  static async setSubscriptionStripeStatus(
    stripe_subscription_status,
    stripe_subscription_id,
  ) {
    const query = `
    UPDATE public.user_subscription
    SET status = 'active', stripe_subscription_status = $1, updated_at = NOW()
    WHERE stripe_subscription_id = $2
    RETURNING *;
  `;

    const values = [stripe_subscription_status, stripe_subscription_id];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error updating subscription status:', error);
      throw error;
    }
  }

  static async cancelUserSubscriptionSchedule({
    user_id,
    subscription_scheduled_id,
  }) {
    try {
      const subscriptionScedule =
        await this.getUserSubscriptionSceduleByStripeScheduleAndUserId({
          user_id,
          subscription_scheduled_id,
        });
      if (!subscriptionScedule) {
        throw new Error('User subscription not found');
      }
      const updatedSubscriptionSchedule =
        await this.updateSubscriptionStatusToCancel(subscriptionScedule.id);
      return updatedSubscriptionSchedule;
    } catch (error) {
      console.error('Error activating user subscription:', error);
      throw error;
    }
  }

  static async cancelUserSubscription(
    { user_id, subscription_id, cancel_popup },
    isSchedule,
  ) {
    try {
      const subscription =
        await this.getUserSubscriptionSceduleBySubscriptionAndUserId(
          { user_id, subscription_id, cancel_popup },
          isSchedule,
        );
      if (!subscription) {
        throw new Error('User subscription not found');
      }
      const updatedSubscriptionSchedule = await this.deleteSubscription(
        subscription.id,
        subscription.stripe_subscription_id,
        subscription.stripe_subscription_scheduled_id,
      );
      return updatedSubscriptionSchedule;
    } catch (error) {
      console.error('Error activating user subscription:', error);
      throw error;
    }
  }

  static async listUserPaymentHistoryData({ user_id }) {
    const query = `
    SELECT 
  up.id AS payment_id,
  COALESCE(
    CASE WHEN up.subscription_id = 1 THEN NULL ELSE up.subscription_id END,
    up.package_id
  ) AS plan_id, -- Unified ID column

  CASE 
    WHEN up.subscription_id IS NOT NULL AND up.subscription_id != 1 THEN 'subscription' 
    WHEN up.package_id IS NOT NULL THEN 'package' 
    ELSE NULL 
  END AS id_type, -- Identify whether it's a subscription or package

  up.amount,
  up.currency,
  up.description,
  up.date,
  up.status AS payment_status,
  up.user_payment_method_id,
  up.stripe_payment_method_id AS payment_stripe_method_id,
  up.stripe_payment_invoice,
  up.stripe_payment_intent_id,
  up.stripe_payment_customer_id,
  up.stripe_payment_subscription_id,
  up.created_at AS payment_created_at,
  upm.id AS payment_method_id,
  upm.metadata,
  upm.type AS method_type,

  COALESCE(
    CASE WHEN up.subscription_id = 1 THEN NULL ELSE s.sub_title END,
    p.sub_title
  ) AS sub_title,

  COALESCE(
    CASE WHEN up.subscription_id = 1 THEN NULL ELSE s.plan_title END,
    p.plan_title
  ) AS plan_title

FROM 
  public.user_payment up

LEFT JOIN 
  public.user_payment_method upm ON up.user_payment_method_id = upm.id

LEFT JOIN 
  public.subscription s ON up.subscription_id = s.id

LEFT JOIN 
  public.package p ON up.package_id = p.id

WHERE 
  up.user_id = $1 
  AND (up.status = 'active' OR up.status = 'paid');

     `;

    const values = [user_id]; // Pass user_id as a parameter

    try {
      const result = await pool.query(query, values);
      return result.rows; // Return all matching rows
    } catch (error) {
      console.error('Error fetching user payment history:', error);
      throw error;
    }
  }

  static async listUserPaymentMethodHistoryRecords({ user_id }) {
    const id = user_id;
    const query = `
      SELECT * FROM public.user_payment_method 
      WHERE user_id = $1;
        
      ; 
    `;

    const values = [user_id]; // Pass user_id as a parameter

    try {
      const result = await pool.query(query, values);
      return result.rows; // Return all matching rows
    } catch (error) {
      console.error('Error fetching user payment history:', error);
      throw error;
    }
  }

  static async listUserPaymentHistory(user_id) {
    try {
      const userPaymentHistory = await this.listUserPaymentHistoryData(user_id);
      if (!userPaymentHistory) {
        throw new Error('User subscription not found');
      }
      return userPaymentHistory;
    } catch (error) {
      console.error('Error retrieving user payment history:', error);
      throw error;
    }
  }

  static async listUserPaymentMethodHistory(user_id) {
    try {
      const userPaymentHistory =
        await this.listUserPaymentMethodHistoryRecords(user_id);
      if (!userPaymentHistory) {
        throw new Error('User subscription not found');
      }
      return userPaymentHistory;
    } catch (error) {
      console.error('Error retrieving user payment history:', error);
      throw error;
    }
  }

  static async updatePaymentMethodStatus({
    user_id,
    stripe_payment_method_id,
  }) {
    const query = `
    UPDATE public.user_payment_method
    SET status = CASE 
        WHEN stripe_payment_method_id = $1 THEN 'active'
        ELSE 'inactive'
    END
    WHERE user_id = $2
    RETURNING *;
  `;

    const getActiveMethodQuery = `
   SELECT *
    FROM public.user_payment_method
    WHERE stripe_payment_method_id = $1;
  `;

    const values = [stripe_payment_method_id, user_id];
    try {
      await pool.query(query, values);
      const getActiveMethodResult = await pool.query(getActiveMethodQuery, [
        stripe_payment_method_id,
      ]);
      return getActiveMethodResult.rows[0];
    } catch (error) {
      console.error('Error updating payment method status:', error);
      throw error;
    }
  }

  static async removePaymentMethod({ user_id, stripe_payment_method_id }) {
    const deletePaymentMethodQuery = `
      DELETE FROM public.user_payment_method
      WHERE stripe_payment_method_id = $1 AND user_id = $2
      RETURNING *;
    `;

    const values = [stripe_payment_method_id, user_id];

    try {
      // Then, delete the payment method
      const deletedPaymentMethod = await pool.query(
        deletePaymentMethodQuery,
        values,
      );

      if (deletedPaymentMethod.rows.length === 0) {
        throw new Error('Failed to remove payment method.');
      }

      return deletedPaymentMethod.rows[0];
    } catch (error) {
      console.error('Error removing payment method:', error);
      throw error;
    }
  }

  static async getSubscriptionByStripeId(stripe_subscription_id) {
    const query = `
    SELECT *
    FROM public.user_subscription
    WHERE stripe_subscription_id = $1;
  `;

    try {
      const values = [stripe_subscription_id];

      const userSubscriptionResult = await pool.query(query, values);

      return userSubscriptionResult.rows[0];
    } catch (error) {
      console.error(
        'Error fetching subscriptions and user subscription:',
        error,
      );
      throw error;
    }
  }

  static async getUserPaymentMethodByStripePaymentMethodId({
    stripe_payment_method_id,
  }) {
    const query = `
    SELECT *
    FROM public.user_payment_method
    WHERE stripe_payment_method_id = $1;
  `;

    try {
      const values = [stripe_payment_method_id];

      const paymentMethodResult = await pool.query(query, values);

      return paymentMethodResult.rows[0];
    } catch (error) {
      console.error(
        'Error fetching user payment method by stripe_payment_method_id:',
        error,
      );
      throw error;
    }
  }

  static async getUserSubscriptionByScheduleId(
    stripe_customer_id,
    stripe_subscription_scheduled_id,
  ) {
    const query = `
    SELECT *
    FROM public.user_subscription
    WHERE stripe_customer_id = $1 AND stripe_subscription_scheduled_id = $2;
  `;

    try {
      const values = [stripe_customer_id, stripe_subscription_scheduled_id];

      const result = await pool.query(query, values);

      return result.rows[0];
    } catch (error) {
      console.error(
        'Error fetching user payment method by stripe_payment_method_id:',
        error,
      );
      throw error;
    }
  }

  static async findByCustomerId(stripe_customer_id) {
    const query = `
    SELECT *
    FROM public.user_subscription
    WHERE stripe_customer_id = $1;
  `;

    try {
      const values = [stripe_customer_id];

      const result = await pool.query(query, values);

      return result.rows[0];
    } catch (error) {
      console.error(
        'Error fetching user payment method by stripe_payment_method_id:',
        error,
      );
      throw error;
    }
  }

  static async getUserById(user_id) {
    const query = `
    SELECT *
    FROM public.user
    WHERE id = $1;
  `;

    try {
      const values = [user_id];

      const result = await pool.query(query, values);

      return result.rows[0];
    } catch (error) {
      console.error(
        'Error fetching user payment method by stripe_payment_method_id:',
        error,
      );
      throw error;
    }
  }

  static async updateGracePeriodStatus(
    subscription_id,
    grace_period_active,
    grace_period_end,
    grace_period_reason,
    status,
    auto_renewal_date,
    stripe_subscription_status,
  ) {
    const query = `
      UPDATE public.user_subscription
      SET 
        grace_period_active = $2, 
        grace_period_end = TO_TIMESTAMP($3), 
        grace_period_reason = $4,
        updated_at = NOW(),
        stripe_subscription_status = $7,
        status=$5,
        auto_renewal_date = $6
      WHERE subscription_id = $1
      RETURNING *;
    `;

    const values = [
      subscription_id,
      grace_period_active,
      grace_period_end,
      grace_period_reason,
      status,
      auto_renewal_date,
      stripe_subscription_status,
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error updating grace period status:', error);
      throw error;
    }
  }

  static async updateUserSubscriptionPlatform(userId, platform) {
    const query = `
      UPDATE public."user"
      SET subscription_buying_platform = $2
      WHERE id = $1
      RETURNING *;
    `;

    const values = [userId, platform];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async create(params, client) {
    if (!client) client = pool;
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_subscription" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await client.query(query, values);
    return response.rows[0];
  }

  static async getUserSubscriptionData(params, client) {
    if (!client) client = pool;
    const condition = params
      .map((obj) => {
        const key = Object.keys(obj)[0];
        const value = obj[key];
        return `${key} = ${value}`;
      })
      .join(' AND ');

    const query = `SELECT * FROM "user_subscription" WHERE ${condition}`;
    const response = await client.query(query);
    return response.rows;
  }

  static async updateById(id, array, client) {
    if (!client) client = pool;
    let columns = '';
    array.forEach((element) => {
      if (typeof element.value !== 'string')
        columns += `"${element.column}" = ${element.value},`;
      else columns += `"${element.column}" = '${element.value}',`;
    });
    columns += `"updated_at" = '${DateTime.now().toFormat(
      'yyyy-MM-dd HH:mm:ss.SSS',
    )}'`;
    const query = `UPDATE "user_subscription" SET ${columns} WHERE id = ${id} RETURNING *`;
    const result = await client.query(query);
    return result.rows;
  }

  static async deleteById(id, client) {
    if (!client) client = pool;
    const result = await client.query(
      'DELETE FROM "user_subscription" WHERE id = $1 RETURNING *',
      [id],
    );
    return result.rows[0];
  }

  static async getAllByIndex(conditions, client) {
    if (!client) client = pool;

    // Ensure conditions is an array
    if (!Array.isArray(conditions) || conditions.length === 0) {
      throw new Error('Conditions must be a non-empty array');
    }

    // Construct the WHERE clause dynamically
    const whereClauses = conditions
      .map((condition, index) => {
        const key = Object.keys(condition)[0]; // Extract key
        return `"${key}" = $${index + 1}`;
      })
      .join(' AND ');

    // Extract values in the same order as the keys
    const values = conditions.map((condition) => Object.values(condition)[0]);

    const query = `SELECT * FROM "user_subscription" WHERE ${whereClauses}`;

    const result = await client.query(query, values);

    return result.rows.length ? result.rows : [];
  }

  static async getByIndex(index, value, client) {
    if (!client) client = pool;
    const query = `SELECT s.* from user_subscription s  WHERE s.${index} = $1 `;
    const result = await client.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async updateAutoRenewStatus(
    user_id,
    subscription_id,
    expired_date,
    auto_renew,
    auto_renewal_date,
    daysToExpire,
  ) {
    const query = `
        UPDATE user_subscription
        SET 
            expired_date = TO_TIMESTAMP($3),
            auto_renew = $4,
            auto_renewal_date = $5,
  
            days_to_expire = $6
            
        WHERE user_id = $1 AND subscription_id = $2
        RETURNING *;
    `;

    const values = [
      user_id,
      subscription_id,
      expired_date,
      auto_renew,
      auto_renewal_date,
      daysToExpire,
    ];

    const { rows } = await pool.query(query, values);
    return rows[0];
  }
  static async getPendingSubscription(stripe_subscription_id) {
    const query = `
      SELECT *
      FROM public.user_subscription
      WHERE stripe_subscription_id = $1
        AND status = 'pending'
      LIMIT 1;
    `;

    const values = [stripe_subscription_id];
    const result = await pool.query(query, values);

    return result.rows[0]; // Return the first matching record, or undefined if no match
  }

  static async getActiveSubscription(stripe_subscription_id) {
    const query = `
      SELECT *
      FROM public.user_subscription
      WHERE stripe_subscription_id = $1
        AND status = 'active'
      LIMIT 1;
    `;

    const values = [stripe_subscription_id];
    const result = await pool.query(query, values);

    return result.rows[0];
  }

  static async removeActiveSubscription(stripe_subscription_id) {
    const query = `
      DELETE FROM public.user_subscription 
      WHERE stripe_subscription_id = $1 
      AND status = 'active' OR status = 'trialing'
      RETURNING *;
    `;

    const values = [stripe_subscription_id];
    const result = await pool.query(query, values);

    return result.rows[0]; // Return the deleted record
  }
  static async removePendingSubscription(stripe_subscription_id) {
    const query = `
      DELETE FROM public.user_subscription 
      WHERE stripe_subscription_id = $1 
      AND status = 'pending'
      RETURNING *;
    `;

    const values = [stripe_subscription_id];
    const result = await pool.query(query, values);

    return result.rows[0]; // Return the deleted record
  }

  static async incrementUserCredit(userId, credits, packageId) {
    const query = `
      UPDATE public.user
      SET ce_coins = COALESCE(ce_coins, 0) + $1,
          package_id = $2
      WHERE id = $3
      RETURNING *;
    `;

    const values = [credits, packageId, userId];
    const result = await pool.query(query, values);

    return result.rows[0];
  }

  static async getPromoCodeByCode(code, subscription) {
    const query = `
      SELECT * FROM offer_code
      WHERE code = $1 AND subscription_id = $2
      LIMIT 1;
    `;

    const values = [code, subscription];
    const result = await pool.query(query, values);

    return result.rows[0]; // returns undefined if not found
  }

  static async getUserPendingScheduled(user_id) {
    const query = `
      SELECT *
      FROM public.user_subscription
      WHERE user_id = $1 AND status = 'pending'
      LIMIT 1;
    `;

    const values = [user_id];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async updateUserSubsbyOriginalTransId(user_id, original_trans_id) {
    const query = `UPDATE user_subscription
    SET user_id = $1
    WHERE ios_original_transaction_id = $2;
    `;
    const values = [user_id, original_trans_id];
    const result = await pool.query(query, values);
    return result.rows[0];
  }
}

module.exports = { UserSubscriptionDal };

const pool = require('../utils/database');

class UserSubscriptionHistoryDal {
  static async createUserSubscriptionHistory(data) {
    const query = `
      INSERT INTO public.user_subscription_history (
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
        stripe_scheduled_start_date
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13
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
      data.stripe_subscription_scheduled_id,
      data.stripe_scheduled_start_date,
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error("Error inserting user subscription history:", error);
      throw error;
    }
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "user_subscription_history" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value) {
    const query = `SELECT * FROM "user_subscription_history" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async create(params, client) {
    if(!client) client = pool
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_subscription_history" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await client.query(query, values);
    return response.rows[0];
   }

}

module.exports = { UserSubscriptionHistoryDal };

const pool = require('../utils/database');

class PaymentDal {

  static async createPaymentMethod(data) {
    const query = `
      INSERT INTO public.payment_method (
        title,
        method_type,
        stripe_payment_intent_id
      )
      VALUES ($1, $2, $3)
      RETURNING *;
    `;

    const values = [
      data.title,
      data.method_type || null,
      data.stripe_payment_intent_id || null,
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error inserting into payment_method:', error);
      throw error;
    }
  }

  static async createPaymentCardMethod(data) {
    const query = `
      INSERT INTO public.payment_card_method (
        payment_method_id,
        card_type,
        card,
        stripe_payment_intent_id
      )
      VALUES ($1, $2, $3, $4)
      RETURNING *;
    `;

    const values = [
      data.payment_method_id,
      data.card_type,
      data.card,
      data.stripe_payment_intent_id || null,
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error inserting into payment_card_method:', error);
      throw error;
    }
  }

  static async createUserPaymentMethod(data) {
    const query = `
      INSERT INTO public.user_payment_method (
        user_id,
        payment_method_id,
        payment_card_method_id,
        metadata,
        status,
        stripe_payment_intent_id
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *;
    `;

    const values = [
      data.user_id,
      data.payment_method_id,
      data.payment_card_method_id,
      data.metadata || null,
      data.status || 'active',
      data.stripe_payment_intent_id || null,
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error inserting into user_payment_method:', error);
      throw error;
    }
  }

  static async getUserPaymentMethods(userId) {
    const query = `
      SELECT 
        upm.id AS user_payment_method_id,
        pm.title AS payment_method_title,
        pm.method_type AS payment_method_type,
        pcm.card_type AS card_type,
        pcm.card AS card,
        upm.metadata AS metadata,
        upm.status AS status,
        upm.stripe_payment_intent_id AS stripe_payment_intent_id,
        upm.created_at AS created_at,
        upm.updated_at AS updated_at
      FROM public.user_payment_method upm
      LEFT JOIN public.payment_method pm
        ON upm.payment_method_id = pm.id
      LEFT JOIN public.payment_card_method pcm
        ON upm.payment_card_method_id = pcm.id
      WHERE upm.user_id = $1;
    `;

    try {
      const result = await pool.query(query, [userId]);
      return result.rows;
    } catch (error) {
      console.error('Error fetching user payment methods:', error);
      throw error;
    }
  }

  static async updateUserPaymentStatusByUserIdAndPaymentIntent({user_id, payment_intent_id, status}) {
    const query = `
      UPDATE "user_payment_method"
      SET "status" = $1, "updated_at" = NOW()
      WHERE "user_id" = $2 AND "stripe_payment_intent_id" = $3
      RETURNING *;
    `;

    const values = [status, user_id, payment_intent_id];

    try {
      const result = await pool.query(query, values);

      if (result.rows.length === 0) {
        throw new Error("No record found with the specified user_id and stripe_payment_intent_id");
      }

      return result.rows[0];
    } catch (error) {
      console.error("Error updating user_payment_method status:", error);
      throw error;
    }
  }



  static async createUserPayment(data) {
    const query = `
      INSERT INTO "user_payment" (
        "user_id",
        "subscription_id",
        "amount",
        "currency",
        "description",
        "status",
        "failed_reason",
        "user_payment_method_id",
        "payment_method_id",
        "stripe_payment_invoice",
        "stripe_payment_intent_id",
        "stripe_payment_customer_id",
        "stripe_payment_subscription_id"
      ) 
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13
      ) 
      RETURNING *;
    `;

    const values = [
      data.user_id,
      data.subscription_id,
      data.amount,
      data.currency,
      data.description || null,
      data.status || 'inactive',
      data.failed_reason || null,
      data.user_payment_method_id,
      data.payment_method_id,
      data.stripe_payment_invoice || null,
      data.stripe_payment_intent_id || null,
      data.stripe_payment_customer_id || null,
      data.stripe_payment_subscription_id || null,
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error("Error inserting into user_payment:", error);
      throw error;
    }
  }

  static async updateUserPaymentStatus(data) {
    const query = `
      UPDATE "user_payment"
      SET 
        "status" = $1,
        "failed_reason" = $2
      WHERE 
        "user_id" = $3 AND 
        "stripe_payment_intent_id" = $4
      RETURNING *;
    `;

    const values = [
      data.status,
      data.failed_reason || null,
      data.user_id,
      data.stripe_payment_intent_id,
    ];

    try {
      const result = await pool.query(query, values);

      if (result.rows.length === 0) {
        throw new Error("No record found with the specified user_id and stripe_payment_intent_id");
      }

      return result.rows[0];
    } catch (error) {
      console.error("Error updating user_payment status:", error);
      throw error;
    }
  }


}

module.exports = { PaymentDal };

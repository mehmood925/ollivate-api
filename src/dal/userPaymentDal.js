const pool = require('../utils/database');

class PaymentDal {


  static async createUserPaymentMethod(data) {
    const query = `
      INSERT INTO public.user_payment_method (
        user_id,
        stripe_payment_method_id,
        metadata,
        status,
        stripe_payment_intent_id,
        type
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *;
    `;

    const values = [
      data.user_id,
      data.stripe_payment_method_id,
      data.metadata || null,
      data.status || 'active',
      data.stripe_payment_intent_id || null,
      data.type || null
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
      SELECT * FROM public.user_payment_method
      WHERE user_id = $1 AND status='active';
    `;
  
    try {
      const result = await pool.query(query, [userId]);
      return result.rows[0];
    } catch (error) {
      console.error('Error fetching user payment methods:', error);
      throw error;
    }
  }
  

  static async updateUserPaymentMethodInterByUserIdAndPaymentIntent({user_id, payment_intent_id}) {
    const query = `
      UPDATE "user_payment_method"
      SET "stripe_payment_intent_id" = $1, "updated_at" = NOW()
      WHERE "user_id" = $2
      RETURNING *;
    `;

    const values = [payment_intent_id, user_id];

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
        "user_payment_method_id",
        "failed_reason",
        "stripe_payment_method_id",
        "stripe_payment_invoice",
        "stripe_payment_intent_id",
        "stripe_payment_customer_id",
        "stripe_payment_subscription_id",
        "package_id"
      ) 
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
      ) 
      RETURNING *;
    `;

    const values = [
      data.user_id,
      data?.subscription_id || null,
      data.amount,
      data.currency,
      data.description || null,
      data.status || 'inactive',
      data.user_payment_method_id || '',
      data.failed_reason || null,
      data.stripe_payment_method_id || null,
      data.stripe_payment_invoice || null,
      data.stripe_payment_intent_id || null,
      data.stripe_payment_customer_id || null,
      data.stripe_payment_subscription_id || null,
      data?.package_id || null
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


  static async getUserActivePaymentMethodByCardLast4(cardLast4, user_id ) {
    const query = `
      SELECT 
        *
      FROM public.user_payment_method
      WHERE metadata->>'card_last4' = $1
      AND user_id = $2;
    `;
  
    const values = [cardLast4, user_id];
  
    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error fetching payment method by card_last4:', error);
      throw error;
    }
  }

  static async getUserActivePaymentMethod(user_id) {
    const query = `
      SELECT 
        *
      FROM public.user_payment_method
      WHERE status = 'active'
      AND user_id = $1;
    `;
  
    const values = [user_id];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  async getUserPaymentMethodsFromDB(userId) {
    const query = `
      SELECT * 
      FROM user_payment_methods 
      WHERE user_id = $1
    `;
  
    const result = await db.query(query, [userId]); // Assuming you are using a `db` object to interact with your database
    
    return result.rows; // Return the rows containing payment method data
  }

  static getFreeSubscription = async() => {
    try {
        const value = 'Free'
        const query = `SELECT * FROM Subscription s where s.sub_title = $1`
        const response = await pool.query(query, [value])
        return response.rows[0]
    } catch (error) {
        // Throw the error to propagate it to the calling function
        throw new Error(`getFreeSubscription Error: ${error.message}`);
    }
}
  
  static async updateUserSubscription(userId, subscriptionId, is_premium) {
    const query = `
      UPDATE public."user"
      SET subscription_id = $2, is_premium = $3
      WHERE id = $1
      RETURNING *;
    `;
  
    const values = [userId, subscriptionId, is_premium];
  
    try {
      const result = await pool.query(query, values);
      return result.rows[0]; // Return the updated user record
    } catch (error) {
      console.error('Error updating subscription_id:', error);
      throw error;
    }
  }

  static async create(params, client) {
    if(!client) client = pool
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_payment" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await client.query(query, values);
    return response.rows[0];
   }

   static async updateUserSubsbyOriginalTransId (user_id, original_trans_id) {
    const query = `UPDATE user_payment
    SET user_id = $1
    WHERE ios_original_transaction_id = $2;
    `
    const values = [user_id, original_trans_id];
    const result = await pool.query(query, values);
    return result.rows[0];
  }
  
  


}

module.exports = { PaymentDal };
module.exports = {
    up: `
      CREATE TABLE IF NOT EXISTS "coupons" (
        "id" SERIAL PRIMARY KEY,
        "stripe_coupon_id" VARCHAR(255) NOT NULL UNIQUE,
        "discount_type" VARCHAR(50) NOT NULL, -- 'percentage' or 'amount'
        "discount_value" DECIMAL(10, 2) NOT NULL,
        "duration" VARCHAR(20) NOT NULL, -- 'once', 'repeating', 'forever'
        "duration_in_months" INTEGER,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
      );
    `,
  
    down: `
      DROP TABLE IF EXISTS "coupons";
    `,
  };

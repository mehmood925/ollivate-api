const stripe = require('stripe')(process.env.STRIPE_TEST_KEY);
const { logger } = require('../src/utils/logger');

const seedCouponsAndPromoCodes = async ({ client }) => {
  try {
    const coupons = await stripe.coupons.list({ limit: 100 });

    for (const coupon of coupons.data) {
      const subscriptionTitle = coupon.name;

      if (!subscriptionTitle) {
        logger.warn(`Skipping coupon with no name: ${coupon.id}`);
        continue;
      }

      // Find matching subscription
      const subscriptionQuery = await client.query(
        'SELECT id FROM subscription WHERE sub_title = $1',
        [subscriptionTitle]
      );
      const subscription = subscriptionQuery.rows[0];

      if (!subscription) {
        logger.warn(`No subscription found for title: ${subscriptionTitle}`);
        continue;
      }

      // Prepare coupon fields
      const discountType = coupon.percent_off ? 'percent' : 'fixed';
      const discountValue = coupon.percent_off || (coupon.amount_off / 100);
      const duration = coupon.duration;
      const durationInMonths = coupon.duration_in_months || null;

      // Insert/update coupon in DB
      const couponQuery = await client.query(
        'SELECT id FROM coupons WHERE stripe_coupon_id = $1',
        [coupon.id]
      );

      let couponId;

      if (couponQuery.rows.length > 0) {
        // Update existing coupon
        await client.query(
          `UPDATE coupons SET 
            discount_type = $2,
            discount_value = $3,
            duration = $4,
            duration_in_months = $5
           WHERE stripe_coupon_id = $1`,
          [coupon.id, discountType, discountValue, duration, durationInMonths]
        );
        couponId = couponQuery.rows[0].id;
      } else {
        // Insert new coupon
        const insertRes = await client.query(
          `INSERT INTO coupons (
            stripe_coupon_id, discount_type, discount_value, duration, duration_in_months
          ) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [coupon.id, discountType, discountValue, duration, durationInMonths]
        );
        couponId = insertRes.rows[0].id;
        logger.info(`Inserted coupon: ${coupon.name}`);
      }

      // Get promo codes for this coupon
      const promoCodes = await stripe.promotionCodes.list({
        coupon: coupon.id,
        limit: 100,
        active: true,
      });

      for (const promoCode of promoCodes.data) {
        const existing = await client.query(
          'SELECT * FROM offer_code WHERE code = $1',
          [promoCode.code]
        );

        const stripeValidFrom = promoCode.created
        ? new Date(new Date(promoCode.created * 1000).setHours(0, 0, 0, 0))
        : null;
        const stripeValidUntil = promoCode.expires_at ? new Date(promoCode.expires_at * 1000) : null;

        if (existing.rows.length > 0) {
          // Update existing offer_code
          await client.query(
            `UPDATE offer_code SET
              stripe_promotion_code_id = $1,
              stripe_coupon_id = $2,
              stripe_valid_until = $3,
              stripe_max_redemptions = $4,
              is_active_for_stripe = true,
              stripe_valid_from = $5,
              discount = $6,
              subscription_id = $7,
              type = $8,
              stripe_only = true
             WHERE code = $9`,
            [
              promoCode.id,
              couponId,
              stripeValidUntil,
              promoCode.max_redemptions,
              stripeValidFrom,
              discountValue,
              subscription.id,
              'redeem',
              promoCode.code,
            ]
          );
        } else {
          // Insert new offer_code
          await client.query(
            `INSERT INTO offer_code (
              code, stripe_promotion_code_id, stripe_coupon_id,
              stripe_valid_until, stripe_max_redemptions, is_active_for_stripe,
              stripe_valid_from, discount, subscription_id, type, stripe_only
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
            [
              promoCode.code,
              promoCode.id,
              couponId,
              stripeValidUntil,
              promoCode.max_redemptions,
              true,
              stripeValidFrom,
              discountValue,
              subscription.id,
              'redeem',
              true,
            ]
          );
        }
      }
    }
  } catch (error) {
    logger.error('Seeder error:', error);
  }
};

module.exports = { seedCouponsAndPromoCodes };

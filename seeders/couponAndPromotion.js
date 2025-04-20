const stripe = require('stripe')(process.env.STRIPE_TEST_KEY); // Add your Stripe secret key
const { couponAndPromotion } = require('../src/data/text/couponAndPromotion');
const { logger } = require('../src/utils/logger');

const seedStripeCoupons = async ({ client }) => {
  try {
    // For each coupon and promotion code pair
    await Promise.all(
      couponAndPromotion.map(async (item) => {
        let stripeCouponId;
        let couponId;
        let stripePromotionCodeId;

        try {
          const subscriptionQuery = await client.query(
            'SELECT id FROM "subscription" WHERE sub_title=$1',
            [item.subscription_title],
          );

          const subscription = subscriptionQuery.rows.pop();

          if (!subscription) {
            console.warn(
              `Subscription not found for title: ${offerCode.subscription_title}`,
            );
          }

          const existingPromotionCode = await stripe.promotionCodes.list({
            code: item.code,
            active: true,
          });

          if (existingPromotionCode.data.length > 0) {
            const promotionCodeToUpdate = existingPromotionCode.data[0];
            await stripe.promotionCodes.update(promotionCodeToUpdate.id, {
              active: false, // Deactivate the promotion code
            });
          }

          // Step 1: Create coupon on Stripe first
          const stripeCoupon = await stripe.coupons.create({
            percent_off:
              item.discount_type === 'percentage'
                ? item.discount_value
                : undefined,
            amount_off:
              item.discount_type === 'amount'
                ? item.discount_value * 100
                : undefined, // Convert to cents if it's amount
            duration: item.duration, // 'once', 'repeating', or 'forever'
            ...(item.duration !== 'forever' && {
              duration_in_months: item.duration_in_months,
            }), // Only include duration_in_months if not 'forever'
          });

          stripeCouponId = stripeCoupon.id;
          logger.info(`âœ… Created Stripe coupon: ${stripeCouponId}`);

          // Step 2: Insert the coupon into the DB after creating the coupon
          const couponQuery = `
            INSERT INTO coupons (
              stripe_coupon_id,
              discount_type,
              discount_value,
              duration,
              duration_in_months
            ) VALUES ($1, $2, $3, $4, $5)
            RETURNING id
          `;
          const couponResult = await client.query(couponQuery, [
            stripeCouponId,
            item.discount_type,
            item.discount_value,
            item.duration,
            item.duration_in_months,
          ]);

          couponId = couponResult.rows[0].id;
          logger.info(`âœ… Inserted coupon into DB with ID: ${couponId}`);

          // Step 3: Create promotion code in Stripe from coupon id
          const stripePromotionCode = await stripe.promotionCodes.create({
            coupon: stripeCouponId,
            code: item.code, // Promotion code from your data
            expires_at: item.valid_until
              ? Math.floor(new Date(item.valid_until).getTime() / 1000)
              : undefined,
            ...(item.max_redemptions && {
              max_redemptions: item.max_redemptions,
            }), // Only include max_redemptions if it exists
          });

          stripePromotionCodeId = stripePromotionCode.id;
          logger.info(
            `âœ… Created Stripe promotion code: ${stripePromotionCodeId}`,
          );
          const promoCheckQuery = `SELECT * FROM offer_code WHERE code = $1`;
          const promoCheckResult = await client.query(promoCheckQuery, [
            item.code,
          ]);

          if (promoCheckResult.rows.length > 0) {
            const promoUpdateQuery = `
              UPDATE offer_code SET
                stripe_promotion_code_id = $1,
                stripe_coupon_id = $2,
                stripe_valid_until = $3,
                stripe_max_redemptions = $4,
                is_active_for_stripe = $5,
                stripe_valid_from = $6,
                discount= $7,
                subscription_id=$8,
                type=$9,
                stripe_only=$10
              WHERE code = $11
            `;

            await client.query(promoUpdateQuery, [
              stripePromotionCodeId,
              couponId,
              item.valid_until,
              item.max_redemptions,
              true,
              item.valid_from,
              item.discount_value,
              subscription.id,
              'redeem',
              true,
              item.code,
            ]);

            logger.info(
              `âœ… Updated existing promotion code in DB: ${item.code}`,
            );
          } else {
            // Step 4: Insert the promotion code linked to the coupon into the DB if it's not already exist
            const promoQuery = `
                INSERT INTO offer_code (
   code,
   stripe_promotion_code_id,
   stripe_coupon_id,
   stripe_valid_until,
   stripe_max_redemptions,
   is_active_for_stripe,
   stripe_valid_from,
   discount,
   subscription_id,
   type,
   stripe_only
 ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
`;

            await client.query(promoQuery, [
              item.code,
              stripePromotionCodeId,
              couponId,
              item.valid_until,
              item.max_redemptions,
              true,
              item.valid_from,
              item.discount_value,
              subscription.id,
              'redeem',
              true,
            ]);

            logger.info(`âœ… Inserted promotion code: ${item.code}`);
          }
        } catch (err) {
          logger.error(
            `âŒ Error processing coupon and promotion code for ${item.code}:`,
            err,
          );
        }
      }),
    );
  } catch (error) {
    logger.error('âŒ Seeder error:', error);
  }
};

module.exports = { seedStripeCoupons };

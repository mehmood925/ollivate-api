const stripe = require('stripe')(process.env.STRIPE_TEST_KEY);
const { couponAndPromotion } = require('../src/data/text/couponAndPromotion');
const { logger } = require('../src/utils/logger');

const seedStripeCoupons = async ({ client }) => {
  try {
    await Promise.all(
      couponAndPromotion.map(async (item) => {
        let stripeCouponId;
        let couponId;
        let stripePromotionCodeId;

        try {
          const subscriptionQuery = await client.query(
            'SELECT id FROM "subscription" WHERE sub_title=$1',
            [item.subscription_title]
          );

          const subscription = subscriptionQuery.rows.pop();
          if (!subscription) {
            console.warn(`Subscription not found for title: ${item.subscription_title}`);
            return;
          }

          // Check if coupon with this code exists via metadata
          const existingCoupons = await stripe.coupons.list({ limit: 100 });
          let stripeCoupon = existingCoupons.data.find(
            (coupon) => coupon.metadata?.code === item.code
          );

          let couponMatches = false;

          // Compare coupon values
          if (stripeCoupon) {
            couponMatches =
              (item.discount_type === 'percentage' && stripeCoupon.percent_off === item.discount_value) ||
              (item.discount_type === 'amount' && stripeCoupon.amount_off === item.discount_value * 100) &&
              stripeCoupon.duration === item.duration &&
              (item.duration !== 'forever' ? stripeCoupon.duration_in_months === item.duration_in_months : true);
          }

          if (!couponMatches) {
            // Create or update the coupon if needed
            stripeCoupon = await stripe.coupons.create({
              percent_off: item.discount_type === 'percentage' ? item.discount_value : undefined,
              amount_off: item.discount_type === 'amount' ? item.discount_value * 100 : undefined,
              duration: item.duration,
              ...(item.duration !== 'forever' && {
                duration_in_months: item.duration_in_months,
              }),
              metadata: { code: item.code },
            });

            logger.info(`✔ Created/Updated Stripe coupon: ${stripeCoupon.id}`);
          } else {
            logger.info(`✔ Found existing matching Stripe coupon: ${stripeCoupon.id}`);
          }

          stripeCouponId = stripeCoupon.id;

          // Check if the coupon exists in DB
          const existingCouponQuery = await client.query(
            `SELECT id FROM coupons WHERE stripe_coupon_id = $1`,
            [stripeCouponId]
          );

          if (existingCouponQuery.rows.length > 0) {
            couponId = existingCouponQuery.rows[0].id;
            logger.info(`✔ Coupon already exists in DB: ${couponId}`);

            // Update the coupon in DB if it already exists
            const couponUpdateQuery = `
              UPDATE coupons SET
                discount_type = $2,
                discount_value = $3,
                duration = $4,
                duration_in_months = $5
              WHERE id = $1
            `;

            await client.query(couponUpdateQuery, [
              couponId,
              item.discount_type,
              item.discount_value,
              item.duration,
              item.duration_in_months,
            ]);

            logger.info(`✔ Updated coupon in DB: ${couponId}`);
          } else {
            // Insert the coupon into DB
            const couponInsertQuery = `
              INSERT INTO coupons (
                stripe_coupon_id, discount_type, discount_value, duration, duration_in_months
              ) VALUES ($1, $2, $3, $4, $5)
              RETURNING id
            `;

            const couponInsertResult = await client.query(couponInsertQuery, [
              stripeCoupon.id,
              item.discount_type,
              item.discount_value,
              item.duration,
              item.duration_in_months,
            ]);

            couponId = couponInsertResult.rows[0].id;
            logger.info(`✔ Inserted coupon into DB: ${couponId}`);
          }

          // 🛡 Check for existing active promotion code
          const existingPromotionCodes = await stripe.promotionCodes.list({
            code: item.code,
            active: true,
            limit: 10,
          });

          let stripePromotionCode;
          const expiresAt = item.valid_until
            ? Math.floor(new Date(item.valid_until).getTime() / 1000)
            : undefined;

          if (existingPromotionCodes.data.length > 0) {
            const existing = existingPromotionCodes.data[0];

            const isSameConfig =
              existing.coupon.id === stripeCouponId &&
              (expiresAt ? existing.expires_at === expiresAt : true) &&
              (item.max_redemptions ? existing.max_redemptions === item.max_redemptions : true);

            if (isSameConfig) {
              stripePromotionCode = existing;
              logger.info(`✔ Reusing existing Stripe promotion code: ${stripePromotionCode.id}`);
            } else {
              // Update the promotion code rather than deactivate it
              stripePromotionCode = await stripe.promotionCodes.update(existing.id, {
                active: true,
              });
            }
          } else {
            // Create a new promotion code if none exist
            stripePromotionCode = await stripe.promotionCodes.create({
              coupon: stripeCouponId,
              code: item.code,
              expires_at: expiresAt,
              ...(item.max_redemptions && { max_redemptions: item.max_redemptions }),
            });
            logger.info(`✔ Created new Stripe promotion code: ${stripePromotionCode.id}`);
          }

          stripePromotionCodeId = stripePromotionCode.id;

          // 🧾 Insert or update offer_code in DB
          const promoCheckQuery = `SELECT * FROM offer_code WHERE code = $1`;
          const promoCheckResult = await client.query(promoCheckQuery, [item.code]);

          if (promoCheckResult.rows.length > 0) {
            const promoUpdateQuery = `
              UPDATE offer_code SET
                stripe_promotion_code_id = $1,
                stripe_coupon_id = $2,
                stripe_valid_until = $3,
                stripe_max_redemptions = $4,
                is_active_for_stripe = $5,
                stripe_valid_from = $6,
                discount = $7,
                subscription_id = $8,
                type = $9,
                stripe_only = $10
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

            logger.info(`✔ Updated existing offer code: ${item.code}`);
          } else {
            const promoInsertQuery = `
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

            await client.query(promoInsertQuery, [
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

            logger.info(`✔ Inserted new offer code: ${item.code}`);
          }
        } catch (err) {
          logger.error(`❌ Error processing code ${item.code}:`, err);
        }
      })
    );
  } catch (error) {
    logger.error('Seeder error:', error);
  }
};

module.exports = { seedStripeCoupons };

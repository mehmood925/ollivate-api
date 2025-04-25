const stripe = require('stripe')(process.env.STRIPE_TEST_KEY);
const { CONSTANTS } = require('../src/constant/constant');
const { OfferCodeDal } = require('../src/dal/offerCode');
const { UserOfferCodeDal } = require('../src/dal/userOfferCode');
const { logger } = require('../src/utils/logger');

const updateStripeCustomerPrices = async ({ client }) => {
  try {
    const subscriptionsToUpdate = [
      CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER_SAVER,
    ];

    for (const subscriptionTitle of subscriptionsToUpdate) {
      const subscriptionRes = await client.query(
        'SELECT id, stripe_price_id FROM subscription WHERE sub_title = $1',
        [subscriptionTitle],
      );

      if (subscriptionRes.rows.length === 0) {
        logger.warn(
          `Subscription not found with title: ${subscriptionTitle}`,
        );
        continue;
      }

      const subscription = subscriptionRes.rows[0];
      const subscriptionId = subscription.id;
      const newPriceId = subscription.stripe_price_id;

      logger.info(
        `Updating users with subscription: ${subscriptionTitle} (ID: ${subscriptionId})`,
      );

      const userSubsRes = await client.query(
        `SELECT id, user_id, stripe_customer_id, stripe_subscription_id, subscription_id
         FROM user_subscription
         WHERE subscription_id = $1 AND stripe_customer_id IS NOT NULL AND stripe_subscription_id IS NOT NULL`,
        [subscriptionId],
      );

      const userSubs = userSubsRes.rows;

      for (const userSub of userSubs) {
        const {
          id: userSubId,
          user_id,
          stripe_subscription_id,
          subscription_id,
        } = userSub;

        try {
          const stripeSub = await stripe.subscriptions.retrieve(
            stripe_subscription_id,
          );

          let isPromoValid = false;
          let coupon;
          let currentDiscount;
          const offerCode = await OfferCodeDal.getByFilter({
            subscription_id: subscription_id,
            stripe_only: true,
          });
          const userCode = await UserOfferCodeDal.getByFilter({
            user_id: user_id,
            offer_code_id: offerCode[0].id,
          });
          if (offerCode?.length > 0 && userCode?.length > 0) {
            currentDiscount = offerCode[0].stripe_promotion_code_id;
          }

          // If there's a discount, check its validity
          if (currentDiscount) {
            const promo = await stripe.promotionCodes.retrieve(currentDiscount);
            coupon = promo.coupon.id;
            const promoExpiresAt = promo.expires_at;
            const nextPhaseStart = stripeSub.current_period_end;
            if (!promoExpiresAt || promoExpiresAt > nextPhaseStart) {
              isPromoValid = true;
            }
          }

          // Retrieve the subscription schedule using the schedule ID
          if (stripeSub.schedule) {
            const schedule = await stripe.subscriptionSchedules.retrieve(
              stripeSub.schedule,
            );

            if (schedule) {
              // Schedule exists — update Phase 1 price
              const phases = [...schedule.phases];

              if (phases.length > 1) {
                const phase1 = phases[1]; // Phase 1 (second phase)

                const currentPhase1Price = phase1.items[0]?.price;
                if (currentPhase1Price !== newPriceId) {
                  phase1.items[0].price = newPriceId;

                  // Ensure `collection_method` is present
                  phase1.collection_method =
                  phase1.collection_method || 'charge_automatically';

                  // Now apply the discount to the subscription schedule if it's still valid
                  await stripe.subscriptionSchedules.update(schedule.id, {
                    end_behavior: 'release',
                    phases: [
                      {
                        items: [
                          {
                            price: stripeSub.items.data[0].price.id,
                            quantity: 1,
                          },
                        ],
                        start_date: stripeSub.current_period_start,
                        end_date: stripeSub.current_period_end,
                        proration_behavior: 'none',
                      },
                      {
                        items: [{ price: newPriceId, quantity: 1 }],
                        start_date: stripeSub.current_period_end,
                        proration_behavior: 'none',
                        ...(coupon &&
                          isPromoValid && { discounts: [{ coupon }] }),
                      },
                    ],
                  });

                  logger.info(`Phase 1 price updated for user ${user_id}`);
                } else {
                  logger.info(
                    `Phase 1 price is already correct for user ${user_id}`,
                  );
                }
              } else {
                logger.warn(
                  `Schedule does not contain Phase 1 for user ${user_id}`,
                );
              }
            } else {
              logger.warn(`No schedule found for user ${user_id}`);
            }
          } else {
            const currentItemId = stripeSub.items.data[0].id;
            const currentPriceId = stripeSub.items.data[0].price.id;

            if (currentPriceId !== newPriceId) {
              await stripe.subscriptions.update(stripe_subscription_id, {
                items: [
                  {
                    id: currentItemId,
                    price: newPriceId,
                  },
                ],
                proration_behavior: 'none',
              });

              logger.info(
                `Subscription price directly updated for user ${user_id}`,
              );
            } else {
              logger.info(
                `Subscription price already correct for user ${user_id}`,
              );
            }
          }
        } catch (err) {
          logger.error(
            `Error updating user ${user_id} (user_sub ID: ${userSubId}): ${err.message}`,
          );
        }
      }
    }
  } catch (err) {
    logger.error('❌ Failed to update Stripe subscription prices:', err);
  }
};

module.exports = { updateStripeCustomerPrices };

require('dotenv').config();
const stripe = require('stripe')(process.env.STRIPE_TEST_KEY);
const { PaymentDal } = require('../dal/userPaymentDal');
const { SubscriptionDal } = require('../dal/subscriptions');
const { UserSubscriptionDal } = require('../dal/userSubscription');
const { logger } = require('../utils/logger');
const { updateHearts } = require('../utils/heart');
const {
  UserSubscriptionHistoryDal,
} = require('../dal/userSubscriptionHistory');
const { CONSTANTS } = require('../constant/constant');
const { getDaysToExpire } = require('../utils/common');
const { UserOfferCodeDal } = require('../dal/userOfferCode');
const { OfferCodeDal } = require('../dal/offerCode');
const { UserDal } = require('../dal');
const { checkAndExpireTrial } = require('../utils/handleFreeTrial');
class StripeService {
  static async createOrRetrieveCustomer({
    email,
    name,
    meta_data,
    payment_method_id,
    user_id,
  }) {
    try {
      // Retrieve customer by email
      const customerList = await stripe.customers.list({
        email,
        limit: 1,
      });

      const paymentMethod = await stripe.paymentMethods.retrieve(payment_method_id);
      if (customerList.data.length > 0|| paymentMethod.customer) {
        const customer = customerList.data[0] || {id: paymentMethod.customer};

        const customerData = await stripe.customers.retrieve(customer.id);

        // Check if the current username is the same as the new one
        if (customerData.metadata.username !== name) {
          await stripe.customers.update(customer.id, {
            metadata: {
              username: name,
            },
          });
        }

        // Check if the payment method is already attached
        const attachedPaymentMethods = await stripe.paymentMethods.list({
          customer: customer.id,
          type: 'card',
        });

        const paymentMethodAttached = attachedPaymentMethods.data.some(
          (pm) => pm.id === payment_method_id,
        );

        // If the payment method is not attached, attach it
        if (!paymentMethodAttached) {
          await stripe.paymentMethods.attach(payment_method_id, {
            customer: customer.id,
          });
          // await UserSubscriptionDal.updatePaymentMethodStatus({
          //   user_id,
          //   stripe_payment_method_id: payment_method_id,
          // });
        }

        // If the customer has a different default payment method, update it
        if (
          customer?.invoice_settings?.default_payment_method !== payment_method_id
        ) {
          await stripe.customers.update(customer.id, {
            invoice_settings: {
              default_payment_method: payment_method_id,
            },
          });
          await UserSubscriptionDal.updatePaymentMethodStatus({
            user_id,
            stripe_payment_method_id: payment_method_id,
          });
        }

        return customer;
      } else {
        // If customer doesn't exist, create a new customer and attach the payment method  
        const newCustomer = await stripe.customers.create({
          email,
          name,
          metadata: meta_data,
          payment_method: payment_method_id,
          invoice_settings: { default_payment_method: payment_method_id },
        });

        return newCustomer;
      }
    } catch (error) {
      throw new Error(
        `Failed to create or retrieve customer: ${error.message}`,
      );
    }
  }

  static async createSubscription({
    customer_id,
    price_id,
    user_id,
    subscription_id,
    isTrial = false,
    payment_method_id, // optional
  }) {
    try {
      let discounts = [];
      let promo_code = '';
      const price = await stripe.prices.retrieve(price_id);

      if (price.type !== 'recurring') {
        throw new Error('Invalid plan selected. Must be recurring.');
      }

      const bestOfferCode = await UserOfferCodeDal.getBestUserOfferCode({
        user_id,
        subscription_id,
      });
      if (bestOfferCode) {
        promo_code = bestOfferCode.code;
      }

      let coupon;
      if (promo_code) {
        const promoCodes = await stripe.promotionCodes.list({
          code: promo_code,
          active: true,
          limit: 1,
        });

        const validPromo = promoCodes.data[0];
        coupon = validPromo.coupon.id;
        if (!validPromo) {
          throw new Error('Invalid or expired promo code');
        }
        const existingPromo = await UserSubscriptionDal.getPromoCodeByCode(
          promo_code,
          subscription_id,
        );
        if (!existingPromo)
          throw new Error('Promo code not valid for this subscription');

        discounts.push({ promotion_code: validPromo.id });
      }

      // 🔥 Handle trial flow
      if (isTrial && payment_method_id) {
        return await stripe.subscriptions.create({
          customer: customer_id,
          items: [{ price: price_id }],
          trial_period_days: 14,
          payment_behavior: 'default_incomplete',
          expand: ['latest_invoice.payment_intent'],
          ...(coupon && { discounts: [{ coupon }] }),
        });
      }

      // 💳 Non-trial flow (current logic)
      return await stripe.subscriptions.create({
        customer: customer_id,
        items: [{ price: price_id }],
        payment_behavior: 'default_incomplete',
        expand: ['latest_invoice.payment_intent'],
        ...(coupon && { discounts: [{ coupon }] }),
      });
    } catch (error) {
      throw new Error(`Failed to create subscription: ${error.message}`);
    }
  }

  static async retrieveInvoice(invoiceId) {
    try {
      return await stripe.invoices.retrieve(invoiceId);
    } catch (error) {
      throw new Error(`Failed to retrieve invoice: ${error.message}`);
    }
  }

  static async retrievePaymentIntent(paymentIntentId) {
    try {
      return await stripe.paymentIntents.retrieve(paymentIntentId);
    } catch (error) {
      throw new Error(`Failed to retrieve payment intent: ${error.message}`);
    }
  }

  static async createUserPayment(
    {
      payment_method_id,
      meta_data,
      price_id,
      product_id,
      subscription_id,
      isTrial = false,
      // isContinueWithoutDiscount,
    },
    user,
  ) {
    try {
      const { card_type, card, card_last4, exp_month, exp_year, type } =
        meta_data;
      const user_id = user.id;
      const userData = await UserSubscriptionDal.getUserById(user_id);

      const { email, first_name, last_name } = userData;
      const name = `${first_name} ${last_name}`;

      const getActiveCardPayment =
        await PaymentDal.getUserActivePaymentMethodByCardLast4(
          card_last4,
          user_id,
        );

      const subscriptionFromDb =
        await SubscriptionDal.getSubscriptionByStripeIds({
          product_id,
          price_id,
        });

      if (!subscriptionFromDb && subscriptionFromDb?.id !== subscription_id) {
        throw new Error("Subscription doesn't esist in DB");
      }

      const customer = await this.createOrRetrieveCustomer({
        email,
        name,
        meta_data,
        payment_method_id:
          getActiveCardPayment?.stripe_payment_method_id || payment_method_id,
        user_id,
      });

      const hasActiveSubscription = await this.hasActiveSubscription({
        customer_id: customer.id,
        price_id,
      });

      if (hasActiveSubscription) {
        throw new Error(
          'You already have an active subscription to this plan.',
        );
      }

      const stripe_subscription = await this.createSubscription({
        customer_id: customer.id,
        price_id,
        user_id,
        subscription_id: subscriptionFromDb.id,
        payment_method_id:
          getActiveCardPayment?.stripe_payment_method_id || payment_method_id,
        isTrial,
        // isContinueWithoutDiscount
      });

      let client_secret = null;
      let payment_intent = null;
      let invoice = null;

      if (!isTrial) {
        invoice = await this.retrieveInvoice(
          stripe_subscription?.latest_invoice?.id,
        );
        payment_intent = await this.retrievePaymentIntent(
          invoice.payment_intent,
        );
        client_secret = payment_intent.client_secret;
      }

      await this.persistPaymentMethodDetails({
        user_id,
        payment_intent_id: payment_intent?.id || null,
        card_type,
        card,
        exp_month,
        exp_year,
        card_last4,
        subscription_id: subscriptionFromDb.id,
        stripe_payment_invoice: stripe_subscription?.latest_invoice?.id,
        stripe_payment_intent_id: payment_intent?.id || null,
        stripe_payment_customer_id: customer.id,
        stripe_payment_subscription_id: stripe_subscription.id,
        amount: stripe_subscription.plan.amount / 100,
        currency: stripe_subscription.currency,
        payment_method_id:
          getActiveCardPayment?.stripe_payment_method_id || payment_method_id,
        getActiveCardPayment,
        type,
      });
      // Check for existing trialing subscription for this user and plan

      // stripe_payment_intent_id subscription payment both
      // payment_intent_id: payment_intent?.id || null, payment
      await this.persistSubscriptionDetails({
        user_id,
        customer,
        stripe_subscription,
        subscription_id: subscriptionFromDb?.id,
        stripe_payment_intent_id: payment_intent?.id || null,
        status: isTrial ? 'trialing' : 'inactive',
        stripe_payment_invoice: stripe_subscription?.latest_invoice?.id,
        stripe_sub_sched: '',
        stripe_sub_sched_start_date: '',
      });

      return {
        client_secret,
        stripe_subscription: stripe_subscription.id,
        customer_id: customer.id,
        invoice_id: invoice?.id,
        payment_intent: payment_intent?.id,
        subscription_id: subscriptionFromDb.id,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  }

  static async hasActiveSubscription({ customer_id, price_id }) {
    try {
      const subscriptions = await stripe.subscriptions.list({
        customer: customer_id,
        status: 'active',
        expand: ['data.plan'],
      });
      return subscriptions.data.some((sub) => sub.plan.id === price_id);
    } catch (error) {
      logger.error('Error checking active subscriptions:', error);
      throw new Error('Unable to check active subscriptions.');
    }
  }

  static async persistPaymentMethodDetails({
    user_id,
    payment_intent_id,
    card_type,
    card,
    exp_month,
    exp_year,
    card_last4,
    subscription_id,
    stripe_payment_invoice,
    stripe_payment_intent_id,
    stripe_payment_customer_id,
    stripe_payment_subscription_id,
    amount,
    currency,
    payment_method_id,
    getActiveCardPayment,
    type,
  }) {
    try {
      //find out user payment method from
      let userPaymentMethod;
      if (!getActiveCardPayment) {
        const userPaymentMethodData = {
          user_id,
          stripe_payment_method_id: payment_method_id,
          metadata: {
            exp_month,
            exp_year,
            card_last4,
            card_type,
            card,
          },
          status: 'active',
          stripe_payment_intent_id: payment_intent_id,
          type,
        };
        userPaymentMethod = await PaymentDal.createUserPaymentMethod(
          userPaymentMethodData,
        );
      }

      return userPaymentMethod;
    } catch (error) {
      logger.error('Error persisting payment method details:', error);
      throw new Error('Failed to save payment method details.');
    }
  }

  static async persistSubscriptionDetails({
    user_id,
    customer,
    stripe_subscription,
    subscription_id,
    stripe_payment_intent_id,
    status,
    stripe_payment_invoice,
    stripe_sub_sched,
    stripe_sub_sched_start_date,
  }) {
    try {
      const currentPeriodEndTimestamp =
        stripe_subscription?.current_period_end || null;
      const currentPeriodEnd = currentPeriodEndTimestamp
        ? new Date(currentPeriodEndTimestamp * 1000)
        : null;

      const daysToExpire = getDaysToExpire(currentPeriodEndTimestamp);

      const data = {
        user_id,
        subscription_id: subscription_id,
        subscription_date: new Date(),
        auto_renewal_date: currentPeriodEnd,
        days_to_expire: daysToExpire || 0,
        stripe_customer_id: customer.id,
        stripe_subscription_id: stripe_subscription?.id || '',
        stripe_subscription_status: stripe_subscription.status,
        stripe_payment_intent_id,
        status,
        stripe_payment_invoice,
        stripe_subscription_scheduled_id: stripe_sub_sched || '',
        stripe_scheduled_start_date: stripe_sub_sched_start_date || null,
        expired_date: currentPeriodEnd,
      };
      await UserSubscriptionDal.createUserSubscription(data);
    } catch (error) {
      logger.error('Error persisting subscription details:', error);
      throw new Error('Failed to save subscription details in the database.');
    }
  }

  static async handleConfirmPayment({ confirmation_id }, user) {
    try {
      const user_id = user.id;
      const payment_intent_id = confirmation_id;
      await UserSubscriptionDal.updateUserSubscriptionPlatform(user_id, 'web');

      const activatedUserSuscription =
        await UserSubscriptionDal.activateUserSubscription({
          user_id,
          payment_intent_id,
        });
      const userData = await UserDal.getByIndex('id', user_id);
      await checkAndExpireTrial(userData);
      return activatedUserSuscription;
    } catch (error) {
      throw new Error(error.message);
    }
  }

  static async handleUpdateSubscription(
    { subscription_id, isContinueWithoutDiscount },
    user,
  ) {
    try {
      const planToUpgrade = await this.getPlanToUpgrade(subscription_id);
      const userActiveSubscription = await this.getUserSubscription(user.id);

      const stripeSubscription = await this.validateStripeCustomer(
        userActiveSubscription,
        userActiveSubscription.stripe_subscription_id,
      );

      const schedule = await this.createSubscriptionSchedule(
        stripeSubscription,
        planToUpgrade.stripe_price_id,
        subscription_id,
        user.id,
        // isContinueWithoutDiscount
      );
      const stripe_sub_sched_start_date = schedule
        ? new Date(schedule.phases[0].end_date * 1000)
        : null;

      await this.persistSubscriptionDetails({
        user_id: user.id,
        customer: { id: schedule.customer },
        stripe_subscription: {
          id: schedule.subscription,
          status: 'pending',
          current_period_end: schedule?.phases[1]?.end_date || null,
        },
        subscription_id: subscription_id,
        stripe_payment_intent_id: '',
        status: 'pending',
        stripe_payment_invoice: '',
        stripe_sub_sched: schedule.id,
        stripe_sub_sched_start_date,
      });
      return { stripe_sub_sched: schedule.id };
    } catch (error) {
      logger.error('Error in upgrading subscription:', error);
      throw new Error(
        `Failed to upgrade subscription. Details: ${JSON.stringify(error)}`,
      );
    }
  }

  static async getPlanToUpgrade(subscriptionId) {
    try {
      return await SubscriptionDal.getSubscriptionById(subscriptionId);
    } catch (error) {
      logger.error('Error in retrieving subscription plan:', error);
      throw new Error('Failed to retrieve the subscription plan.');
    }
  }

  static async getUserSubscription(userId) {
    try {
      const subscription =
        await UserSubscriptionDal.getUserSubscriptionByUserId(userId);
      if (!subscription) {
        throw new Error(
          'User does not have an active subscription to upgrade.',
        );
      }
      return subscription;
    } catch (error) {
      logger.error('Error in retrieving user subscription:', error);
      throw new Error('Failed to retrieve user subscription.');
    }
  }

  static async getUserPremiumSubscription(userId) {
    try {
      const hasPaidSubscription =
        await UserSubscriptionDal.getUserPremiumSubscription(userId);
      logger.info('has paid subscription::', hasPaidSubscription);
      return hasPaidSubscription;
    } catch (error) {
      logger.error('Error in retrieving user subscription:', error);
      throw new Error('Failed to retrieve user subscription.');
    }
  }

  static async validateStripeCustomer(userSubscription, stripeSubscriptionId) {
    try {
      const stripeSubscription =
        await stripe.subscriptions.retrieve(stripeSubscriptionId);
      if (stripeSubscription.customer !== userSubscription.stripe_customer_id) {
        throw new Error(
          'Stripe customer ID does not match the database record.',
        );
      }

      if (stripeSubscription.status !== userSubscription.status) {
        throw new Error(
          "Stripe subscription status doesn't match the database status.",
        );
      }

      return stripeSubscription;
    } catch (error) {
      logger.error('Error in validating Stripe customer:', error);
      throw new Error('Failed to validate Stripe customer.');
    }
  }
  static async cancelSubscriptionAtPeriodEnd(subscriptionId) {
    try {
      // Retrieve subscription details
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      const schedule = subscription.schedule;
      if (schedule) {
        // Case 1: Subscription has a schedule -> Update schedule
        await stripe.subscriptionSchedules.release(schedule);
      }
      const cancelledSubscription = await stripe.subscriptions.update(
        subscriptionId,
        {
          cancel_at_period_end: true,
        },
      );
      return cancelledSubscription;
    } catch (error) {
      logger.error('Error in canceling subscription at period end:', error);
      throw new Error('Failed to cancel subscription at period end.');
    }
  }

  /**
   * Creates a subscription schedule for upgrading from a monthly to a yearly plan.
   * @param {object} subscription - The current subscription object retrieved from Stripe.
   * @param {string} upgradeDownGradePriceId - The price ID of the yearly plan.
   * @returns {Promise<object>} - The created subscription schedule.
   */
  static async createSubscriptionSchedule(
    subscription,
    upgradeDownGradePriceId,
    subscription_id,
    user_id,
    // isContinueWithoutDiscount
  ) {
    try {
      let schedule;
      if (subscription.schedule) {
        schedule = await stripe.subscriptionSchedules.retrieve(
          subscription.schedule,
        );
      } else {
        schedule = await stripe.subscriptionSchedules.create({
          from_subscription: subscription.id,
        });
      }

      // Check if there is an active discount applied to the subscription
      let currentDiscount = ''

      // const userCode = await UserOfferCodeDal.getByFilter({
      //   user_id: user_id,
      //   subscription_id: subscription_id,
      // });
      // // (userCode?.length > 0 && isContinueWithoutDiscount)
      // if (userCode?.length) {

      // }
      const offerCode = await OfferCodeDal.getByFilter({
        subscription_id: subscription_id,
        stripe_only: true,
      })

      const userCode = await UserOfferCodeDal.getByFilter({
        user_id: user_id,
        offer_code_id: offerCode[0].id,
      });
      if (offerCode?.length > 0 && userCode?.length > 0) {
        currentDiscount = offerCode[0].stripe_promotion_code_id;
      }
      let coupon;
      let isPromoValid = false;
      // If there's a discount, check its validity
      if (currentDiscount) {
        const promo = await stripe.promotionCodes.retrieve(currentDiscount);
        coupon = promo.coupon.id;
        const promoExpiresAt = promo.expires_at;
        const nextPhaseStart = subscription.current_period_end;
        if (!promoExpiresAt || promoExpiresAt > nextPhaseStart) {
          isPromoValid = true;
        }
      }
      const now = Math.floor(Date.now() / 1000);

    const isTrialActive = subscription.trial_start && subscription.trial_end && subscription.trial_end > now;
 

      // Now apply the discount to the subscription schedule if it's still valid
      await stripe.subscriptionSchedules.update(schedule.id, {
        end_behavior: 'release',
        phases: [
          {
            items: [
              { price: subscription.items.data[0].price.id, quantity: 1 },
            ],
            start_date: subscription.current_period_start,
            end_date: subscription.current_period_end,
            proration_behavior: 'none',
            ...(isTrialActive && { trial: true }),
          },
          {
            items: [{ price: upgradeDownGradePriceId, quantity: 1 }],
            start_date: subscription.current_period_end,
            proration_behavior: 'none',
            ...(coupon && isPromoValid && { discounts: [{ coupon }] }),
          },
        ],
      });

      // isPromoValid: 'Your upgrade will starts with the actual price'
      if (coupon && !isPromoValid) {
        return {
          schedule,
          message:
            'Your promo code has expired. You will be charged the full amount.',
        };
      }
      return schedule;
    } catch (error) {
      logger.error('Error creating subscription schedule:', error);
      throw error;
    }
  }

  static async handleCancelSubscriptionSchedule({ subscription_id }, user) {
    try {
      const user_id = user.id;
      const canceledUserSuscriptionSchedule =
        await UserSubscriptionDal.cancelUserSubscription(
          {
            user_id,
            subscription_id,
          },
          true,
        );
      const canceledSchedule = await this.cancelSubscriptionSchedule(
        canceledUserSuscriptionSchedule.stripe_subscription_scheduled_id,
        canceledUserSuscriptionSchedule.stripe_subscription_id,
      );
      const data = {
        user_id,
        subscription_id: canceledUserSuscriptionSchedule.subscription_id,
        subscription_date: new Date(),
        auto_renewal_date:
          canceledUserSuscriptionSchedule.auto_renewal_date || null,
        days_to_expire: canceledUserSuscriptionSchedule.days_to_expire || 0,
        stripe_customer_id: canceledUserSuscriptionSchedule.stripe_customer_id,
        stripe_subscription_id:
          canceledUserSuscriptionSchedule.stripe_subscription_id || '',
        stripe_subscription_status:
          canceledUserSuscriptionSchedule.stripe_subscription_status || '',
        stripe_payment_intent_id:
          canceledUserSuscriptionSchedule.stripe_payment_intent_id || '',
        status: canceledUserSuscriptionSchedule.status,
        stripe_payment_invoice:
          canceledUserSuscriptionSchedule.stripe_payment_invoice || '',
      };
      await UserSubscriptionHistoryDal.createUserSubscriptionHistory(data);
      return { id: canceledSchedule.id };
    } catch (error) {
      throw new Error(error.message);
    }
  }

  static async cancelSubscriptionSchedule(scheduleId, subscriptionId) {
    try {
      await stripe.subscriptionSchedules.release(scheduleId);
      const updatedSubscription = await stripe.subscriptions.update(
        subscriptionId,
        {
          cancel_at_period_end: true,
        },
      );

      return updatedSubscription;
    } catch (error) {
      logger.error('Error canceling subscription schedule:', error);
      throw error;
    }
  }

  static async handleCancelSubscription(
    { subscription_id, cancel_popup, isTrial },
    user,
  ) {
    try {
      const user_id = user.id;

      const userSubscription =
        await UserSubscriptionDal.getUserSubscriptionSceduleBySubscriptionAndUserId(
          {
            user_id,
            subscription_id,
            cancel_popup,
          },
        );
      if (userSubscription.stripe_subscription_status === CONSTANTS.PAID || isTrial) {
        const canceledSchedule = await this.cancelSubscription(
          userSubscription.stripe_subscription_id,
        );

        const expired_date = canceledSchedule.current_period_end;
        const auto_renew = false;
        const auto_renewal_date = null;
        const daysToExpire = getDaysToExpire(expired_date);
        const subscription = await UserSubscriptionDal.updateAutoRenewStatus(
          user_id,
          subscription_id,
          expired_date,
          auto_renew,
          auto_renewal_date,
          daysToExpire,
        );
        return { subscription };
      }
      
     
      if(!isTrial){
         await this.cancelIncompleteSubscription(
        userSubscription.stripe_subscription_id,
      );
           const canceledUserIncompleteSuscription =
        await UserSubscriptionDal.deleteSubscription(
          userSubscription.id,
          userSubscription.stripe_subscription_id,
        );
      const data = {
        user_id,
        subscription_id: canceledUserIncompleteSuscription.subscription_id,
        subscription_date: new Date(),
        auto_renewal_date:
          canceledUserIncompleteSuscription.auto_renewal_date || null,
        days_to_expire: canceledUserIncompleteSuscription.days_to_expire || 0,
        stripe_customer_id:
          canceledUserIncompleteSuscription.stripe_customer_id,
        stripe_subscription_id:
          canceledUserIncompleteSuscription.stripe_subscription_id || '',
        stripe_subscription_status:
          canceledUserIncompleteSuscription.status || '',
        stripe_payment_intent_id:
          canceledUserIncompleteSuscription.stripe_payment_intent_id || '',
        status: canceledUserIncompleteSuscription.status,
        stripe_payment_invoice:
          canceledUserIncompleteSuscription.stripe_payment_invoice || '',
      };
      await UserSubscriptionHistoryDal.createUserSubscriptionHistory(data);
      }

     
      // await UserSubscriptionDal.updateUserSubscriptionPlatform(user_id, null);
    } catch (error) {
      logger.error('Subscription cancellation error:', error.message);
      throw new Error(error.message);
    }
  }

  static async cancelIncompleteSubscription(subscription_id) {
    return await stripe.subscriptions.cancel(subscription_id);
  }

  static async cancelSubscription(subscription_id) {
    try {
      const canceledSubscription =
        await this.cancelSubscriptionAtPeriodEnd(subscription_id);
      return canceledSubscription;
    } catch (error) {
      logger.error('Error canceling subscription:', error);
      throw error;
    }
  }

  //For webhook handling

  static async handleStripeWebhook(req, res) {
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const sig = req.headers['stripe-signature'];
    logger.info('Signatue Header', sig);
    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
    } catch (err) {
      logger.error(`Webhook signature verification failed: ${err.message}`);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }
    await this.handleWebHookEvents(event);

    return { status: 'Webhook received' };
  }

  static async handleWebHookEvents(event) {
    try {
      logger.info('Event:', JSON.stringify(event));
      logger.info('Type', event.type);
      switch (event.type) {
        case 'invoice.payment_succeeded':
          logger.info('Invoice Payment Succeded Event');
          await this.handleInvoicePaymentSucceeded(event.data.object);
          break;

        case 'invoice.payment_failed':
          logger.info('Invoice Payment Failed Event');
          await this.handleInvoicePaymentFailed(event.data.object);
          break;
        case 'customer.subscription.deleted':
          logger.info('Subscription Deleted Event');
          await this.handleSubscriptionDeleted(event.data.object);
          break;
        default:
          logger.info(`Unhandled event type: ${event.type}`);
      }
    } catch (err) {
      logger.error(`Error handling webhook event: ${err.message}`, err);
    }
  }

  //Refactor this
  static async handleInvoicePaymentSucceeded(successfulInvoice) {
    logger.info(
      'handleInvoicePaymentSucceeded called with payload:',
      JSON.stringify(successfulInvoice),
    );

    if (!successfulInvoice.subscription) {
      logger.warn('Invoice does not have a subscription. Exiting.');
      return;
    }
    const subscriptionByStripeId =
      await UserSubscriptionDal.getSubscriptionByStripeId(
        successfulInvoice.subscription,
      );

    if (!successfulInvoice.payment_intent) {
      logger.info(
        'Invoice does not have a payment_intent, you are in a trial period',
      );
      const subscription = await stripe.subscriptions.retrieve(
        successfulInvoice.subscription,
      );
      const trialStart = new Date(subscription.trial_start * 1000); // Convert from Unix timestamp
      const trialEnd = new Date(subscription.trial_end * 1000);
      await UserDal.updateById(subscriptionByStripeId.user_id, [
        { column: 'free_trial_availed', value: true },
        { column: 'trial_start_date', value: trialStart.toISOString() },
        { column: 'trial_end_date', value: trialEnd.toISOString() },
        { column: 'free_trial_status', value: CONSTANTS.ACTIVE },
        { column: 'heart', value: -1 },
        {
          column: 'subscription_id',
          value: subscriptionByStripeId.subscription_id,
        },

        // { column: 'stripe_customer_id', value: customer.id },
      ]);
      return;
    }

    //Check here if stripe subscription has schedule and status is pending make it active
    //Remove previous active also
    //Update payment to DB

    const userPendingSubscription =
      await UserSubscriptionDal.getPendingSubscription(
        successfulInvoice.subscription,
      );

    if (userPendingSubscription) {
      //delete from userSubscription where status is active and update it inside user history
      const deletedActiveSubscription =
        await UserSubscriptionDal.removeActiveSubscription(
          successfulInvoice.subscription,
        );
      if (deletedActiveSubscription) {
        await UserDal.updateById(deletedActiveSubscription.user_id, [
            { column: 'free_trial_status', value: 'expired' },
            { column: 'trial_start_date', value: null },
            { column: 'trial_end_date', value: null },
          ]);
        const data = {
          user_id: deletedActiveSubscription.user_id,
          subscription_id: deletedActiveSubscription.subscription_id,
          subscription_date: new Date(),
          auto_renewal_date:
            deletedActiveSubscription.auto_renewal_date || null,
          days_to_expire: deletedActiveSubscription.days_to_expire || 0,
          stripe_customer_id: deletedActiveSubscription.stripe_customer_id,
          stripe_subscription_id:
            deletedActiveSubscription.stripe_subscription_id || '',
          stripe_subscription_status: deletedActiveSubscription.status || '',
          stripe_payment_intent_id:
            deletedActiveSubscription.stripe_payment_intent_id || '',
          status: deletedActiveSubscription.status,
          stripe_payment_invoice:
            deletedActiveSubscription.stripe_payment_invoice || '',
        };

        await UserSubscriptionHistoryDal.createUserSubscriptionHistory(data);
      }
    }

    logger.info(
      'Retrieving subscription by Stripe ID:',
      JSON.stringify(successfulInvoice.subscription),
    );

    if (subscriptionByStripeId) {
      logger.info('Subscription found:', subscriptionByStripeId);

      const stripeSubscription = await stripe.subscriptions.retrieve(
        successfulInvoice.subscription,
      );
      logger.info('Stripe Subscription retrieved:', stripeSubscription);

      await UserSubscriptionDal.setSubscriptionStripeStatus(
        successfulInvoice.status,
        successfulInvoice.subscription,
      );
      logger.info(
        'Updated subscription Stripe status:',
        successfulInvoice.status,
      );

      const userSubscription = subscriptionByStripeId;

      if (successfulInvoice.status === CONSTANTS.PAID) {
        logger.info('Invoice is paid. Updating user subscription.');

        // If the previous status was 'trialing', update user_subscription and user
        if (
          userSubscription.status === 'trialing' &&
          successfulInvoice.amount_paid > 0
        ) {
          // Gather all relevant fields from Stripe subscription and invoice
          const currentPeriodEnd = stripeSubscription.current_period_end
            ? new Date(
                stripeSubscription.current_period_end * 1000,
              ).toISOString()
            : null;
          const daysToExpire = stripeSubscription.current_period_end
            ? Math.ceil(
                (stripeSubscription.current_period_end * 1000 - Date.now()) /
                  (1000 * 60 * 60 * 24),
              )
            : null;
          const updateFields = [
            { column: 'status', value: CONSTANTS.PAID },
            {
              column: 'stripe_subscription_status',
              value: CONSTANTS.PAID,
            },
            { column: 'auto_renewal_date', value: currentPeriodEnd },
            { column: 'expired_date', value: currentPeriodEnd },
            { column: 'days_to_expire', value: daysToExpire },
            {
              column: 'auto_renew',
              value: stripeSubscription.cancel_at_period_end === false,
            },
            { column: 'stripe_subscription_id', value: stripeSubscription.id },
            {
              column: 'stripe_customer_id',
              value: stripeSubscription.customer,
            },
            { column: 'stripe_payment_invoice', value: successfulInvoice.id },
            {
              column: 'stripe_payment_intent_id',
              value: successfulInvoice.payment_intent,
            },
            {
              column: 'stripe_subscription_scheduled_id',
              value: stripeSubscription.schedule || null,
            },
            { column: 'stripe_scheduled_start_date', value: null },
            {
              column: 'stripe_subscription_current_id',
              value: stripeSubscription.id,
            },
            // Add iOS fields if needed, e.g. ios_original_transaction_id, ios_transaction_id, ios_bundle_id, ios_web_order_line_item_id
          ];
          await UserSubscriptionDal.updateById(
            userSubscription.id,
            updateFields,
          );
          await UserDal.updateById(userSubscription.user_id, [
            { column: 'free_trial_status', value: 'expired' },
            { column: 'trial_start_date', value: null },
            { column: 'trial_end_date', value: null },
          ]);

        }

        logger.info('Retreiveing user pending subscription');

        // Updates platform and renewal expiration date
        await UserSubscriptionDal.updateUserSubscriptionPlatform(
          userSubscription.user_id,
          'web',
        );
        logger.info(
          'Updated user subscription platform for user:',
          userSubscription.user_id,
        );

        if (userSubscription.grace_period_active) {
          logger.info(
            'User has an active grace period. Removing subscription cancellation.',
          );
          await this.removeSubscriptionCancellation(
            userSubscription,
            successfulInvoice,
            stripeSubscription,
          );
        } else {
          logger.info('Updating subscription details.');
          await this.updateSubscriptionDetails(
            userSubscription,
            stripeSubscription,
          );
        }

        const userPaymentMethod = await PaymentDal.getUserPaymentMethods(
          userSubscription.user_id,
        );
        logger.info('Retrieved user payment method:', userPaymentMethod);

        let paymentIntent = {};
        if (successfulInvoice.payment_intent) {
          logger.info(
            'Retrieving payment intent:',
            JSON.stringify(successfulInvoice.payment_intent),
          );
          paymentIntent = await stripe.paymentIntents.retrieve(
            successfulInvoice.payment_intent,
          );
        }

        const userPaymentData = {
          user_id: userSubscription.user_id,
          subscription_id: userSubscription.subscription_id,
          amount: successfulInvoice.amount_paid / 100, // Convert cents to dollars
          currency: successfulInvoice.currency || '',
          description: paymentIntent?.description || '',
          status: successfulInvoice.status,
          user_payment_method_id: userPaymentMethod.id,
          failed_reason: '',
          stripe_payment_method_id:
            paymentIntent?.payment_method ||
            userPaymentMethod?.stripe_payment_method_id ||
            '',
          stripe_payment_invoice: paymentIntent?.invoice || '',
          stripe_payment_intent_id: paymentIntent?.id || '',
          stripe_payment_customer_id:
            paymentIntent?.customer || successfulInvoice.customer,
          stripe_payment_subscription_id: successfulInvoice.subscription,
        };

        logger.info(
          'Creating user payment record:',
          JSON.stringify(userPaymentData),
        );
        await PaymentDal.createUserPayment(userPaymentData);

        const isPremium = await this.getUserPremiumSubscription(
          userSubscription.user_id,
        );
        await updateHearts({ userId: userSubscription.user_id, isPremium });

        logger.info(
          'Updating user subscription with premium status:',
          isPremium,
        );
        await PaymentDal.updateUserSubscription(
          userSubscription.user_id,
          userSubscription.subscription_id,
          isPremium,
        );

        const userData = await UserSubscriptionDal.getUserById(
          userSubscription.user_id,
        );

        // Handle user free trial
        const user = await UserDal.getByIndex('id', userSubscription.user_id);
        // await checkAndExpireTrial(user)

        logger.info(
          'Retrieved user data for email notification:',
          JSON.stringify(userData),
        );
      }
    }
  }

  static async removeSubscriptionCancellation(
    userSubscription,
    successfulInvoice,
    stripeSubscription,
  ) {
    logger.info(
      'Removing subscription cancellation for subscription:',
      successfulInvoice.subscription,
    );

    const subscription = await stripe.subscriptions.retrieve(
      successfulInvoice.subscription,
    );

    if (!subscription.schedule) {
      const updatedSubscription = await stripe.subscriptions.update(
        successfulInvoice.subscription,
        {
          cancel_at: null,
        },
      );
      logger.info('Subscription cancellation removed:', updatedSubscription);
    } else {
      // Step 2: Retrieve the subscription schedule
      const schedule = await stripe.subscriptionSchedules.retrieve(
        subscription.schedule,
      );
      await stripe.subscriptionSchedules.release(schedule.id);
      await stripe.subscriptions.update(successfulInvoice.subscription, {
        cancel_at: null,
      });
    }

    const currentPeriodEndTimestamp =
      stripeSubscription?.current_period_end || null;
    const currentPeriodEnd = currentPeriodEndTimestamp
      ? new Date(currentPeriodEndTimestamp * 1000)
      : null;

    logger.info(
      'Updating grace period status for subscription:',
      userSubscription.subscription_id,
    );
    await UserSubscriptionDal.updateGracePeriodStatus(
      userSubscription.subscription_id,
      false,
      null,
      '',
      'active',
      currentPeriodEnd || userSubscription.auto_renewal_date,
      successfulInvoice.status,
    );

    const expired_date = null;
    const auto_renew = true;
    const auto_renewal_date = currentPeriodEnd;
    const daysToExpire = getDaysToExpire(currentPeriodEndTimestamp);

    logger.info(
      'Updating auto-renew status for user:',
      userSubscription.user_id,
    );
    await UserSubscriptionDal.updateAutoRenewStatus(
      userSubscription.user_id,
      userSubscription.subscription_id,
      expired_date,
      auto_renew,
      auto_renewal_date,
      daysToExpire,
    );
  }

  static async updateSubscriptionDetails(userSubscription, stripeSubscription) {
    logger.info(
      'Updating subscription details for user:',
      userSubscription.user_id,
    );

    const expired_date = stripeSubscription?.current_period_end;
    const auto_renewal_date = expired_date
      ? new Date(expired_date * 1000)
      : null;
    const daysToExpire = getDaysToExpire(expired_date);

    logger.info('Auto-renewal details:', {
      expired_date,
      auto_renewal_date,
      daysToExpire,
    });

    await UserSubscriptionDal.updateAutoRenewStatus(
      userSubscription.user_id,
      userSubscription.subscription_id,
      expired_date,
      true,
      auto_renewal_date,
      daysToExpire,
    );

    logger.info(
      'Subscription details updated successfully for user:',
      userSubscription.user_id,
    );
  }

  static async updateGracePeriodDefaultState(
    userSubscription,
    successfulInvoice,
  ) {
    logger.info(
      'Resetting grace period to default state for subscription:',
      userSubscription.subscription_id,
    );

    await UserSubscriptionDal.updateGracePeriodStatus(
      userSubscription.subscription_id,
      false,
      null,
      '',
      'active',
      userSubscription.auto_renewal_date,
      successfulInvoice.status,
    );

    logger.info(
      'Grace period reset successfully for subscription:',
      userSubscription.subscription_id,
    );
  }

  static async handleInvoicePaymentFailed(invoiceFailed) {
    try {
      logger.info(
        'handle invoice failed payload',
        JSON.stringify(invoiceFailed),
      );
      const stripeSubscriptionId = invoiceFailed?.subscription;

      if (!stripeSubscriptionId) {
        return logger.error(
          'Subscription ID is missing in invoiceFailed event.',
        );
      }

      const userSub =
        await UserSubscriptionDal.getSubscriptionByStripeId(
          stripeSubscriptionId,
        );
      if (userSub && userSub.status === 'trialing') {
        // Expire the trial in your DB
        await UserSubscriptionDal.deleteById(userSub.id);
        await UserDal.updateById(userSub.user_id, [
          { column: 'trial_start_date', value: null },
          { column: 'trial_end_date', value: null },
          { column: 'free_trial_status', value: 'expired' },
          { column: 'subscription_id', value: 1 },
          { column: 'hear', value: 1 },
        ]);
      }

      const subscriptionInDB =
        await UserSubscriptionDal.getActiveSubscription(stripeSubscriptionId);

      if (!subscriptionInDB) {
        return logger.error(
          `Subscription not found in DB for Stripe ID: ${stripeSubscriptionId}`,
        );
      }

      if (subscriptionInDB.grace_period_active) {
        return logger.info(
          `Grace period ended. Sending notification for user ID: ${subscriptionInDB.user_id}`,
        );
      }

      const subscriptionForInvoiceFailed =
        await stripe.subscriptions.retrieve(stripeSubscriptionId);
      if (!subscriptionForInvoiceFailed) {
        return logger.error(
          `Stripe subscription not found: ${stripeSubscriptionId}`,
        );
      }

      if (!invoiceFailed.payment_intent) {
        return logger.warn(
          `No payment intent found for subscription: ${stripeSubscriptionId}, skipping retry logic.`,
        );
      }

      const paymentIntent = await stripe.paymentIntents.retrieve(
        invoiceFailed.payment_intent,
      );
      const failureCode = paymentIntent.last_payment_error?.code;
      const failureMessage =
        paymentIntent.last_payment_error?.message ||
        'No failure message provided.';

      if (failureCode) {
        await this.processPaymentFailure(
          stripeSubscriptionId,
          failureCode,
          failureMessage,
          subscriptionInDB,
        );
      }
    } catch (err) {
      logger.error(`Error in handleInvoicePaymentFailed: ${err.message}`, {
        error: err,
      });
    }
  }

  static async handlePendingSubscription(stripeSubscriptionId) {
    const userPendingSubscription =
      await UserSubscriptionDal.getPendingSubscription(stripeSubscriptionId);
    if (!userPendingSubscription) {
      return;
    }

    const deletedPendingSubscription =
      await UserSubscriptionDal.removePendingSubscription(stripeSubscriptionId);
    if (deletedPendingSubscription) {
      await UserSubscriptionHistoryDal.createUserSubscriptionHistory({
        user_id: deletedPendingSubscription.user_id,
        subscription_id: deletedPendingSubscription.subscription_id,
        subscription_date: new Date(),
        auto_renewal_date: deletedPendingSubscription.auto_renewal_date || null,
        days_to_expire: deletedPendingSubscription.days_to_expire || 0,
        stripe_customer_id: deletedPendingSubscription.stripe_customer_id,
        stripe_subscription_id:
          deletedPendingSubscription.stripe_subscription_id || '',
        stripe_subscription_status: deletedPendingSubscription.status || '',
        stripe_payment_intent_id:
          deletedPendingSubscription.stripe_payment_intent_id || '',
        status: deletedPendingSubscription.status,
        stripe_payment_invoice:
          deletedPendingSubscription.stripe_payment_invoice || '',
      });

      await this.cancelSubscriptionSchedule(
        deletedPendingSubscription.stripe_subscription_scheduled_id,
        deletedPendingSubscription.stripe_subscription_id,
      );
    }
  }

  static async processPaymentFailure(
    stripeSubscriptionId,
    failureCode,
    failureMessage,
    subscriptionInDB,
  ) {
    const failureActions = {
      insufficient_funds: {
        extendGrace: true,
        subject: 'Payment Failed: Insufficient Funds',
      },
      expired_card: {
        extendGrace: true,
        subject: 'Payment Failed: Expired Card',
      },
    };

    const action = failureActions[failureCode] || {
      extendGrace: false,
      subject: `Payment Failed: ${failureCode}`,
    };
    if (action.extendGrace && !subscriptionInDB.grace_period_active) {
      await this.handlePendingSubscription(stripeSubscriptionId);
      await this.extendSubscriptionGracePeriod(
        stripeSubscriptionId,
        failureCode,
        subscriptionInDB,
      );
      const isPremium = await this.getUserPremiumSubscription(
        subscriptionInDB.user_id,
      );
      await updateHearts({ userId: subscriptionInDB.user_id, isPremium });
      await PaymentDal.updateUserSubscription(
        subscriptionInDB.user_id,
        subscriptionInDB.subscription_id,
        isPremium,
      );
    } else {
      logger.warn(
        `Unrecognized failure code for subscription: ${stripeSubscriptionId}. Manual review may be required.`,
      );
    }
  }

  static async extendSubscriptionGracePeriod(
    stripeSubscriptionId,
    reason,
    userSubscription,
  ) {
    try {
      logger.info(
        `Fetching subscription details for ID: ${stripeSubscriptionId}`,
      );
      const subscription =
        await stripe.subscriptions.retrieve(stripeSubscriptionId);

      const gracePeriod = 16 * 24 * 60 * 60; // 16 days in seconds
      const newPeriodEnd = subscription.current_period_end + gracePeriod;

      logger.info(
        `Extending grace period for subscription ${stripeSubscriptionId} by 16 days. New period end: ${new Date(newPeriodEnd * 1000)}`,
      );
      const subscriptionScheduleId = subscription.schedule;
      if (subscriptionScheduleId) {
        // Retrieve the subscription schedule
        const schedule = await stripe.subscriptionSchedules.retrieve(
          subscriptionScheduleId,
        );
        // Update the subscription schedule with the new cancel_at value
        await stripe.subscriptionSchedules.update(schedule.id, {
          end_behavior: 'cancel', // Ensures it cancels AFTER the last phase runs
          phases: schedule.phases.map((phase) => ({
            items: phase.items.map((item) => ({
              price: item.price,
              quantity: item.quantity,
            })),
            start_date: schedule.phases[0].start_date,
            end_date: newPeriodEnd,
            collection_method:
              schedule.phases[0].collection_method || 'charge_automatically',
          })),
        });

        console.log(
          `Subscription schedule updated with new cancel_at: ${newPeriodEnd}`,
        );
      } else {
        logger.info(
          'Subscription does not have an associated subscription schedule delete',
        );
        //**** */ Extend billing cycle instead of using *****//
        await stripe.subscriptions.update(subscription.id, {
          cancel_at: newPeriodEnd,
        });
      }

      logger.info(`Subscription updated with new cancel_at: ${newPeriodEnd}`);
      logger.info(
        `Extended cancellation for subscription ${subscription.id} until ${new Date(newPeriodEnd * 1000)}`,
      );

      logger.info(
        `Updating grace period status in DB for subscription ID: ${userSubscription.subscription_id}`,
      );
      await UserSubscriptionDal.updateGracePeriodStatus(
        userSubscription.subscription_id,
        true,
        newPeriodEnd,
        reason,
        CONSTANTS.BILLING_GRACE_PERIOD,
        null,
        CONSTANTS.BILLING_GRACE_PERIOD,
      );

      const daysToExpire = getDaysToExpire(newPeriodEnd);
      logger.info(`Days to expire calculated: ${daysToExpire}`);

      logger.info(
        `Updating auto-renew status in DB for user ID: ${userSubscription.user_id}`,
      );
      //Todo: this can be done in above method fix
      await UserSubscriptionDal.updateAutoRenewStatus(
        userSubscription.user_id,
        userSubscription.subscription_id,
        newPeriodEnd,
        false,
        null,
        daysToExpire,
      );

      logger.info(
        `Grace period extension process completed for subscription ID: ${stripeSubscriptionId}`,
      );
    } catch (err) {
      logger.error(
        `Error in extendSubscriptionGracePeriod: ${err.message}`,
        err,
      );
    }
  }

  static async handleSubscriptionDeleted(deleteSubscription) {
    try {
      logger.info('Delete Subscription::', JSON.stringify(deleteSubscription));
      logger.info(
        `Processing subscription deletion for ID: ${deleteSubscription?.id}`,
      );

      if (!deleteSubscription?.id) {
        logger.warn('No subscription ID provided in deleteSubscription event.');
        return;
      }

      logger.info(
        `Retrieving subscription from database for Stripe ID: ${deleteSubscription.id}`,
      );
      const subscriptionDeletedDB =
        await UserSubscriptionDal.getSubscriptionByStripeId(
          deleteSubscription.id,
        );

      if (!subscriptionDeletedDB) {
        logger.error(
          `Subscription not found in DB for Stripe ID: ${deleteSubscription.id}`,
        );
        return;
      }

      if (subscriptionDeletedDB && subscriptionDeletedDB.status === 'trialing') {
        // Expire the trial in your DB
        await UserDal.updateById(subscriptionDeletedDB.user_id, [
          { column: 'trial_start_date', value: null },
          { column: 'trial_end_date', value: null },
          { column: 'free_trial_status', value: 'expired' },
          { column: 'subscription_id', value: 1 },
          { column: 'heart', value: 10 },
          { column: 'is_premium', value: false },
        ]);
      }

      logger.info(
        `Subscription found in DB: ${subscriptionDeletedDB.subscription_id}, User ID: ${subscriptionDeletedDB.user_id}`,
      );

      const userData = await UserSubscriptionDal.getUserById(
        subscriptionDeletedDB.user_id,
      );

      if (subscriptionDeletedDB.grace_period_active) {
        logger.info('Grace Period Ended');
        logger.info(
          `Grace period. Sending notification for user ID: ${subscriptionDeletedDB.user_id}`,
        );
      }

      const { user_id, subscription_id } = subscriptionDeletedDB;

      logger.info(
        `Cancelling user subscription for user ID: ${user_id}, subscription ID: ${subscription_id}`,
      );
      const canceledUserSubscription =
        await UserSubscriptionDal.cancelUserSubscription({
          user_id,
          subscription_id,
        });

      logger.info(
        `Logging subscription history for user ID: ${user_id}, subscription ID: ${subscription_id}`,
      );
      const data = {
        user_id,
        subscription_id: canceledUserSubscription.subscription_id,
        subscription_date: new Date(),
        auto_renewal_date: canceledUserSubscription.auto_renewal_date || null,
        days_to_expire: canceledUserSubscription.days_to_expire || 0,
        stripe_customer_id: canceledUserSubscription.stripe_customer_id,
        stripe_subscription_id:
          canceledUserSubscription.stripe_subscription_id || '',
        stripe_subscription_status: 'inactive',
        stripe_payment_intent_id:
          canceledUserSubscription.stripe_payment_intent_id || '',
        status: 'deleted',
        stripe_payment_invoice:
          canceledUserSubscription.stripe_payment_invoice || '',
      };

      await UserSubscriptionHistoryDal.createUserSubscriptionHistory(data);
      logger.info(
        `Subscription history logged successfully for user ID: ${user_id}`,
      );

      const customer = deleteSubscription.customer;
      logger.info(
        `Checking for other active subscriptions by customer ID: ${customer}`,
      );
      const findByCustomerId =
        await UserSubscriptionDal.findByCustomerId(customer);

      if (findByCustomerId) {
        logger.info(
          `Active subscription found for customer ID: ${customer}, updating premium status.`,
        );
        const isPremium = await this.getUserPremiumSubscription(
          findByCustomerId.user_id,
        );

        await updateHearts({
          userId: findByCustomerId.user_id,
          isPremium,
        });

        await PaymentDal.updateUserSubscription(
          findByCustomerId.user_id,
          findByCustomerId.subscription_id,
          isPremium,
        );

        logger.info(
          `User premium status updated for user ID: ${findByCustomerId.user_id}`,
        );
      } else {
        logger.info(
          `No active subscription found for user ID: ${user_id}, switching to free subscription.`,
        );
        const isPremium = await this.getUserPremiumSubscription(user_id);
        const getFreeSubscription = await PaymentDal.getFreeSubscription();

        await updateHearts({
          userId: user_id,
          isPremium,
        });

        await PaymentDal.updateUserSubscription(
          user_id,
          getFreeSubscription.id,
          isPremium,
        );

        logger.info(
          `User switched to free subscription for user ID: ${user_id}`,
        );

        // Make platform null as payment was deleted
        await UserSubscriptionDal.updateUserSubscriptionPlatform(user_id, null);
        logger.info(`Platform reset to null for user ID: ${user_id}`);

        logger.info(
          `Subscription expiration notification sent for user ID: ${user_id}`,
        );
      }
    } catch (err) {
      logger.error(`Error in handleSubscriptionDeleted: ${err.message}`, err);
    }
  }

  static async listUserPaymentHistory(user) {
    try {
      const user_id = user.id;
      const userPaymentHistory =
        await UserSubscriptionDal.listUserPaymentHistory(
          {
            user_id,
          },
          true,
        );
      return userPaymentHistory;
    } catch (error) {
      throw new Error(error.message);
    }
  }

  static async listUserPaymentMethodHistory(user) {
    try {
      const user_id = user.id;
      const userPaymentHistory =
        await UserSubscriptionDal.listUserPaymentMethodHistory({
          user_id,
        });
      return userPaymentHistory;
    } catch (error) {
      throw new Error(error.message);
    }
  }

  static async createUserPaymentMethod(data, user) {
    //add try catch here
    try {
      const { meta_data, payment_method_id } = data;
      const user_id = user.id;
      const userData = await UserSubscriptionDal.getUserById(user_id);
      const { email, first_name, last_name } = userData;
      let name = `${first_name} ${last_name}`;
      const { exp_month, exp_year, card_last4, card_type, card, type } =
        meta_data;

      const getActiveCardPayment =
        await PaymentDal.getUserActivePaymentMethodByCardLast4(
          card_last4,
          user_id,
        );
      const paymentMethodId =
        getActiveCardPayment?.stripe_payment_method_id || payment_method_id;
      const customerList = await stripe.customers.list({
        email,
        limit: 1,
      });

      if (customerList.data.length > 0) {
        const customer = customerList.data[0];

        const attachedPaymentMethods = await stripe.paymentMethods.list({
          customer: customer.id,
          type: 'card',
        });

        const paymentMethodAttached = attachedPaymentMethods.data.some(
          (pm) => pm.id === paymentMethodId,
        );

        //Matlab yahan user ka card already attach bhi hai aur db mai bhi hai
        //Koi zaroorat hi nahi hai yai card add karnay ki
        if (paymentMethodAttached) {
          throw new Error('This card already added please add a new card');
        }

        const userPaymentMethodData = {
          user_id,
          stripe_payment_method_id: paymentMethodId,
          metadata: {
            exp_month,
            exp_year,
            card_last4,
            card_type,
            card,
          },
          status: 'inactive',
          type,
        };
        const userPaymentData = await this.addUserPaymentMethodD(
          userPaymentMethodData,
        );

        await stripe.paymentMethods.attach(payment_method_id, {
          customer: customer.id,
        });
        return userPaymentData;
      } else {
        //agar card koi aur user add karday same tou kia also check
        // If customer doesn't exist, create a new customer and attach the payment method

        const userPaymentMethodData = {
          user_id,
          stripe_payment_method_id: payment_method_id,
          metadata: {
            exp_month,
            exp_year,
            card_last4,
            card_type,
            card,
          },
          status: 'active',
          type,
        };
        const userPaymentData = await this.addUserPaymentMethodD(
          userPaymentMethodData,
        );
        await stripe.customers.create({
          email,
          name,
          metadata: meta_data,
          payment_method: payment_method_id,
          invoice_settings: { default_payment_method: payment_method_id },
        });
        return userPaymentData;
      }
    } catch (err) {
      logger.info('ERR:::', err);
      throw new Error(err.message);
    }
  }

  static async updateUserPaymentMethod(data, user) {
    const paymentMethodId = data.stripe_payment_method_id;
    const card_last4 = data.card_last4;
    const user_id = user.id;
    const getActiveCardPayment =
      await PaymentDal.getUserActivePaymentMethodByCardLast4(
        card_last4,
        user_id,
      );
    if (!getActiveCardPayment) {
      throw new Error('The card you are trying to active does not exist');
    }
    if (getActiveCardPayment?.status === 'active') {
      throw new Error(
        'This card is already active please select the different payment method for activation.',
      );
    }
    const getStripeCustomer =
      await this.getCustomerByPaymentMethodId(paymentMethodId);
    if (
      getStripeCustomer.invoice_settings.default_payment_method !==
      paymentMethodId
    ) {
      await stripe.customers.update(getStripeCustomer.id, {
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
      });
      return await UserSubscriptionDal.updatePaymentMethodStatus({
        user_id,
        stripe_payment_method_id: paymentMethodId,
      });
    }
  }
  static async removeUserPaymentMethod(data, user) {
    const paymentMethodId = data.stripe_payment_method_id;
    const user_id = user.id;

    const getActiveCardPayment =
      await PaymentDal.getUserActivePaymentMethodByCardLast4(
        data.card_last4,
        user_id,
      );
    if (getActiveCardPayment?.status === 'active') {
      throw new Error('You cannot remove an active payment method.');
    }
    const getStripeCustomer =
      await this.getCustomerByPaymentMethodId(paymentMethodId);
    if (
      getStripeCustomer.invoice_settings.default_payment_method ===
      paymentMethodId
    ) {
      throw new Error('You cannot remove the default payment method.');
    }

    const paymentMethodExists =
      await stripe.paymentMethods.retrieve(paymentMethodId);
    if (!paymentMethodExists) {
      throw new Error('Payment method not found.');
    }

    const removedPayment = await UserSubscriptionDal.removePaymentMethod({
      user_id,
      stripe_payment_method_id: paymentMethodId,
    });

    await stripe.paymentMethods.detach(paymentMethodId);
    return removedPayment;
  }

  static async addUserPaymentMethodD(userPaymentMethodData) {
    const userPaymentMethodRecord = await PaymentDal.createUserPaymentMethod(
      userPaymentMethodData,
    );
    return userPaymentMethodRecord;
  }

  static async getCustomerByPaymentMethodId(paymentMethodId) {
    try {
      const paymentMethod =
        await stripe.paymentMethods.retrieve(paymentMethodId);

      if (!paymentMethod.customer) {
        throw new Error('No customer associated with this payment method');
      }

      const customer = await stripe.customers.retrieve(paymentMethod.customer);

      return customer;
    } catch (error) {
      logger.error('Error retrieving customer:', error.message);
      throw error;
    }
  }

  static async createCustomerForTrial({ email, name, meta_data, user_id }) {
    return await stripe.customers.create({
      email,
      name,
      metadata: { ...meta_data, user_id },
    });
  }
}

module.exports = { StripeService };

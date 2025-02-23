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
const { EmailService } = require('../utils/email');
const { getDaysToExpire } = require('../utils/common');
const {
  sendEmailNotification,
} = require('../utils/userSubscriptionEmailNotifications');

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

      if (customerList.data.length > 0) {
        const customer = customerList.data[0];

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
          customer.invoice_settings.default_payment_method !== payment_method_id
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

  static async createSubscription({ customer_id, price_id }) {
    try {
      const price = await stripe.prices.retrieve(price_id);

      // Check if the price is recurring
      if (price.type !== 'recurring') {
        throw new Error(
          'You have selected a free or one-time plan. Please choose a monthly or yearly recurring plan.',
        );
      }

      return await stripe.subscriptions.create({
        customer: customer_id,
        items: [{ price: price_id }],
        payment_behavior: 'default_incomplete',
        expand: ['latest_invoice.payment_intent'],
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
    { payment_method_id, meta_data, price_id, product_id, subscription_id },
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
      });

      const invoice = await this.retrieveInvoice(
        stripe_subscription?.latest_invoice?.id,
      );
      const payment_intent = await this.retrievePaymentIntent(
        invoice.payment_intent,
      );
      const client_secret = payment_intent.client_secret;

      await this.persistPaymentMethodDetails({
        user_id,
        payment_intent_id: payment_intent.id,
        card_type,
        card,
        exp_month,
        exp_year,
        card_last4,
        subscription_id: subscriptionFromDb.id,
        stripe_payment_invoice: stripe_subscription?.latest_invoice?.id,
        stripe_payment_intent_id: payment_intent.id,
        stripe_payment_customer_id: customer.id,
        stripe_payment_subscription_id: stripe_subscription.id,
        amount: stripe_subscription.plan.amount / 100,
        currency: stripe_subscription.currency,
        payment_method_id:
          getActiveCardPayment?.stripe_payment_method_id || payment_method_id,
        getActiveCardPayment,
        type,
      });

      await this.persistSubscriptionDetails({
        user_id,
        customer,
        stripe_subscription,
        subscription_id: subscriptionFromDb.id,
        stripe_payment_intent_id: payment_intent.id,
        status: 'inactive',
        stripe_payment_invoice: stripe_subscription?.latest_invoice?.id,
        stripe_sub_sched: '',
        stripe_sub_sched_start_date: '',
      });

      return {
        client_secret,
        stripe_subscription: stripe_subscription.id,
        customer_id: customer.id,
        invoice_id: invoice?.id,
        payment_intent: payment_intent.id,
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

      //No need of this

      const userPaymentData = {
        user_id,
        subscription_id,
        amount,
        currency,
        description: '',
        status: 'inactive',
        failed_reason: '',
        user_payment_method_id:
          getActiveCardPayment?.id || userPaymentMethod.id,
        stripe_payment_method_id:
          getActiveCardPayment?.stripe_payment_method_id || payment_method_id, //Replace it with stripe payment id
        stripe_payment_invoice,
        stripe_payment_intent_id,
        stripe_payment_customer_id,
        stripe_payment_subscription_id,
      };
      const userPayment = await PaymentDal.createUserPayment(userPaymentData);
      return userPayment;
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
    stripe_subscription_current_id,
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
        stripe_subscription_current_id,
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
      // await PaymentDal.updateUserPaymentMethodInterByUserIdAndPaymentIntent(
      //   {
      //     user_id,
      //     payment_intent_id: activatedUserSuscription.stripe_payment_intent_id,
      //     status: 'active'
      //   })
      await PaymentDal.updateUserPaymentStatus({
        status: 'active',
        failed_reason: '',
        user_id,
        stripe_payment_intent_id:
          activatedUserSuscription.stripe_payment_intent_id,
      });
      return activatedUserSuscription;
    } catch (error) {
      throw new Error(error.message);
    }
  }

  static async handleUpdateSubscription({ subscription_id }, user) {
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
        stripe_subscription_current_id: userActiveSubscription.stripe_subscription_id,
      });
      return { stripe_sub_sched: schedule.id };
    } catch (error) {
      logger.error('Error in upgrading subscription:', error);
      throw new Error('Failed to upgrade subscription.');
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

  // static async cancelSubscriptionAtPeriodEnd(subscriptionId) {
  //   try {
  //     return await stripe.subscriptions.update(subscriptionId, {
  //       cancel_at_period_end: true,
  //     });
  //   } catch (error) {
  //     logger.error('Error in canceling subscription at period end:', error);
  //     throw new Error('Failed to cancel subscription at period end.');
  //   }
  // }

  static async cancelSubscriptionAtPeriodEnd(subscriptionId) {
    try {
      // Retrieve subscription details
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);

      // Extract current plan details
      const currentPlan = subscription.items.data[0].plan;

      if (subscription.schedule) {
        // Case 1: Subscription has a schedule -> Update schedule
        const schedule = await stripe.subscriptionSchedules.retrieve(subscription.schedule);

        await stripe.subscriptionSchedules.update(schedule.id, {
          end_behavior: 'cancel', // Ensures it cancels AFTER the last phase runs
          phases: schedule.phases.map((phase, index) => ({
            items: phase.items.map(item => ({
              price: item.price,
              quantity: item.quantity
            })),
            start_date: schedule.phases[0].start_date,
            end_date: subscription.current_period_end,
            collection_method: schedule.phases[0].collection_method || 'charge_automatically'
          }))
        });

        return {
          message: 'Subscription schedule will complete all phases before canceling.',
          currentPlan
        };
      } else {
        // Case 2: No schedule -> Just set cancel at period end
        await stripe.subscriptions.update(subscriptionId, {
          cancel_at_period_end: true
        });

        return {
          message: 'Subscription will complete its billing cycle before canceling.',
          currentPlan
        };
      }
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
  static async createSubscriptionSchedule(subscription, upgradeDownGradePriceId) {
    try {
      let schedule;
      if (subscription.schedule) {
        schedule = await stripe.subscriptionSchedules.retrieve(subscription.schedule);
      } else {
        schedule = await stripe.subscriptionSchedules.create({
          from_subscription: subscription.id,
        });
      }
      await stripe.subscriptionSchedules.update(schedule.id, {
        end_behavior: "release",
        phases: [
          {
            items: [{ price: subscription.items.data[0].price.id, quantity: 1 }],
            start_date: subscription.current_period_start,
            end_date: subscription.current_period_end,
            proration_behavior: "none",
          },
          {
            items: [{ price: upgradeDownGradePriceId, quantity: 1 }],
            start_date: subscription.current_period_end,
            proration_behavior: "none"
          }
        ]
      });
      return schedule;
    } catch (error) {
      logger.error('Error creating subscription schedule:', error);
      throw error;
    }
  }


  async cancelScheduleAndRestoreSubscription(scheduleId) {
    try {
      // Step 1: Retrieve the schedule
      const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId);

      // Step 2: Get the original subscription ID
      const subscriptionId = schedule.subscription;
      if (!subscriptionId) throw new Error('No subscription found in schedule');

      // Step 3: Cancel the schedule (stops the upgrade/downgrade)
      await stripe.subscriptionSchedules.cancel(scheduleId);

      // Step 4: Ensure the subscription is still active (optional, only needed if paused)
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      if (subscription.status === 'paused') {
        await stripe.subscriptions.update(subscriptionId, { pause_collection: null });
      }

      console.log(`Schedule canceled. Subscription (${subscriptionId}) restored.`);
      return { success: true, subscriptionId };
    } catch (error) {
      console.error('Error canceling schedule:', error);
      return { success: false, error: error.message };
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
        canceledUserSuscriptionSchedule.stripe_subscription_id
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
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      const previousPriceId = subscription.items.data[0].price.id; // Get the previous plan

      // Retrieve the schedule
      const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId);

      // Update the schedule to switch back to the previous plan
      const updatedSchedule = await stripe.subscriptionSchedules.update(scheduleId, {
        phases: [
          {
            items: [{ price: previousPriceId, quantity: 1 }],
            start_date: schedule.phases[0].start_date,
            end_date: subscription.current_period_end, 
            proration_behavior: 'none'
          }
        ]
      });

      return updatedSchedule;



    } catch (error) {
      logger.error('Error canceling subscription schedule:', error);
      throw error;
    }
  }

  static async handleCancelSubscription(
    { subscription_id, cancel_popup },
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
      if (userSubscription.stripe_subscription_status === CONSTANTS.PAID) {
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
      await this.cancelIncompleteSubscription(userSubscription.stripe_subscription_id);
      const canceledUserIncompleteSuscription = await UserSubscriptionDal.deleteSubscription(userSubscription.id, userSubscription.stripe_subscription_id);
      const data = {
        user_id,
        subscription_id: canceledUserIncompleteSuscription.subscription_id,
        subscription_date: new Date(),
        auto_renewal_date: canceledUserIncompleteSuscription.auto_renewal_date || null,
        days_to_expire: canceledUserIncompleteSuscription.days_to_expire || 0,
        stripe_customer_id: canceledUserIncompleteSuscription.stripe_customer_id,
        stripe_subscription_id: canceledUserIncompleteSuscription.stripe_subscription_id || '',
        stripe_subscription_status: canceledUserIncompleteSuscription.status || '',
        stripe_payment_intent_id:
          canceledUserIncompleteSuscription.stripe_payment_intent_id || '',
        status: canceledUserIncompleteSuscription.status,
        stripe_payment_invoice:
          canceledUserIncompleteSuscription.stripe_payment_invoice || '',
      };
      await UserSubscriptionHistoryDal.createUserSubscriptionHistory(data);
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
        case 'invoice.created':
          logger.info('Invoice Created Event');
          await this.handleInvoiceCreated(event.data.object);

          break;

        case 'invoice.finalized':
          logger.info(event.data.object);
          break

        case 'subscription_schedule.created':
          logger.info(event.data.object);
          logger.info(event.data.object);
          const latestInvoicee = await stripe.invoices.retrieve(event.data.object.latest_invoice);
          break;

        case 'customer.subscription.created':
          logger.info(event.data.object);
          const latestInvoice = await stripe.invoices.retrieve(event.data.object.latest_invoice);
          console.log(latestInvoice);
          break;

        case 'invoice.payment_succeeded':
          logger.info('Invoice Payment Succeded Event');
          await this.handleInvoicePaymentSucceeded(event.data.object);
          break;

        case 'invoice.payment_failed':
          logger.info('Invoice Payment Failed Event');
          await this.handleInvoicePaymentFailed(event.data.object);
          break;
        // case 'subscription_schedule.updated':
        //   logger.info('Subscription Schedule Event');
        //   await this.handleSubscriptionScheduleUpdated(event.data.object, event.data.previous_attributes.phases);
        //   break;
        case 'customer.subscription.trial_will_end':
          logger.info('Subscription Trial Event Ended');
          // await this.handleSubscriptionTrialEnd(event.data.object);
          break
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

  static async handleInvoiceCreated(invoiceCreated) {
    logger.info('handleInvoiceCreated called with payload:', JSON.stringify(invoiceCreated));

    if (!invoiceCreated?.subscription) {
      logger.warn('Invoice does not have a subscription. Exiting.');
      return;
    }

    logger.info('Retrieving Stripe subscription for:', JSON.stringify(invoiceCreated.subscription));
    const stripeSubscription = await stripe.subscriptions.retrieve(invoiceCreated.subscription);

    logger.info('Stripe Subscription retrieved:', JSON.stringify(stripeSubscription));

    if (stripeSubscription) {
      let currentPeriodEndTimestamp = null;
      let status = stripeSubscription.status;

      if (stripeSubscription.schedule) {
        logger.info('Subscription has a schedule. Retrieving schedule:', JSON.stringify(stripeSubscription.schedule));
        const schedule = await stripe.subscriptionSchedules.retrieve(stripeSubscription.schedule);


        logger.info('Subscription schedule retrieved:', schedule);
        status = status === 'active' ? status : 'pending';


        if (schedule?.phases && schedule.phases.length > 1) {
          currentPeriodEndTimestamp = schedule.phases[1]?.end_date;
          logger.info('Current period end timestamp from schedule:', currentPeriodEndTimestamp);
        }
      } else {
        currentPeriodEndTimestamp = stripeSubscription?.current_period_end || null;
        logger.info('Current period end timestamp from subscription:', currentPeriodEndTimestamp);
      }

      const currentPeriodEnd = currentPeriodEndTimestamp
        ? new Date(currentPeriodEndTimestamp * 1000)
        : null;

      const daysToExpire = getDaysToExpire(currentPeriodEndTimestamp);
      logger.info(`Days to expire: ${daysToExpire}`);

      await UserSubscriptionDal.updateScheduledSubscriptionInvoice(
        invoiceCreated.id,
        stripeSubscription.id,
        status,
        currentPeriodEnd,
        daysToExpire,
      );

      logger.info('subscription invoice.');
    }
  }


  static async handleInvoicePaymentSucceeded(successfulInvoice) {
    logger.info(
      'handleInvoicePaymentSucceeded called with payload:',
      JSON.stringify(successfulInvoice),
    );

    if (!successfulInvoice.subscription) {
      logger.warn('Invoice does not have a subscription. Exiting.');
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
    const subscriptionByStripeId =
      await UserSubscriptionDal.getSubscriptionByStripeId(
        successfulInvoice.subscription,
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
        logger.info(
          'Retrieved user data for email notification:',
          JSON.stringify(userData),
        );

        if (successfulInvoice.billing_reason === 'subscription_create') {
          logger.info('Sending email: Subscription purchased.');
          sendEmailNotification(
            userSubscription,
            userData,
            CONSTANTS.SUBSCRIPTION_PAID,
          );
        } else if (successfulInvoice.billing_reason === 'subscription_cycle') {
          logger.info('Sending email: Subscription renewed.');
          sendEmailNotification(
            userSubscription,
            userData,
            CONSTANTS.SUBSCRIPTION_RENEW,
          );
        }
      }
    }
  }



  static async removeSubscriptionCancellation(userSubscription, successfulInvoice, stripeSubscription) {
    logger.info('Removing subscription cancellation for subscription:', successfulInvoice.subscription);

    const updatedSubscription = await stripe.subscriptions.update(successfulInvoice.subscription, {
      cancel_at: null,
    });
    logger.info('Subscription cancellation removed:', updatedSubscription);

    const currentPeriodEndTimestamp = stripeSubscription?.current_period_end || null;
    const currentPeriodEnd = currentPeriodEndTimestamp ? new Date(currentPeriodEndTimestamp * 1000) : null;

    logger.info('Updating grace period status for subscription:', userSubscription.subscription_id);
    await UserSubscriptionDal.updateGracePeriodStatus(
      userSubscription.subscription_id,
      false,
      null,
      '',
      'active',
      currentPeriodEnd || userSubscription.auto_renewal_date,
      successfulInvoice.status
    );

    const expired_date = null;
    const auto_renew = true;
    const auto_renewal_date = currentPeriodEnd;
    const daysToExpire = getDaysToExpire(currentPeriodEndTimestamp);

    logger.info('Updating auto-renew status for user:', userSubscription.user_id);
    await UserSubscriptionDal.updateAutoRenewStatus(
      userSubscription.user_id,
      userSubscription.subscription_id,
      expired_date,
      auto_renew,
      auto_renewal_date,
      daysToExpire
    );
  }

  static async updateSubscriptionDetails(userSubscription, stripeSubscription) {
    logger.info('Updating subscription details for user:', userSubscription.user_id);

    const expired_date = stripeSubscription?.current_period_end;
    const auto_renewal_date = expired_date ? new Date(expired_date * 1000) : null;
    const daysToExpire = getDaysToExpire(expired_date);

    logger.info('Auto-renewal details:', {
      expired_date,
      auto_renewal_date,
      daysToExpire
    });

    await UserSubscriptionDal.updateAutoRenewStatus(
      userSubscription.user_id,
      userSubscription.subscription_id,
      expired_date,
      true,
      auto_renewal_date,
      daysToExpire
    );

    logger.info('Subscription details updated successfully for user:', userSubscription.user_id);
  }


  static async updateGracePeriodDefaultState(userSubscription, successfulInvoice) {
    logger.info('Resetting grace period to default state for subscription:', userSubscription.subscription_id);

    await UserSubscriptionDal.updateGracePeriodStatus(
      userSubscription.subscription_id,
      false,
      null,
      '',
      'active',
      userSubscription.auto_renewal_date,
      successfulInvoice.status
    );

    logger.info('Grace period reset successfully for subscription:', userSubscription.subscription_id);
  }


  static async handleInvoicePaymentFailed(invoiceFailed) {
    try {
      logger.info('handle invoice failed payload', JSON.stringify(invoiceFailed));
      const stripeSubscriptionId = invoiceFailed?.subscription;

      if (!stripeSubscriptionId) {
        logger.error('Subscription ID is missing in invoiceFailed event.');
        return;
      }

      const subscriptionForInvoiceFailed = await stripe.subscriptions.retrieve(stripeSubscriptionId);
      if (!subscriptionForInvoiceFailed) {
        logger.error(`Stripe subscription not found: ${stripeSubscriptionId}`);
        return;
      }

      const subscriptionInDB = await UserSubscriptionDal.getSubscriptionByStripeId(stripeSubscriptionId);
      if (!subscriptionInDB) {
        logger.error(`Subscription not found in DB for ID: ${stripeSubscriptionId}`);
        return;
      }

      const userData = await UserSubscriptionDal.getUserById(subscriptionInDB.user_id);

      // Handle grace period email if already active
      if (subscriptionInDB.grace_period_active) {
        logger.info(`Sending grace period expiration email for subscription: ${stripeSubscriptionId}`);
        sendEmailNotification(subscriptionInDB, userData, CONSTANTS.SUBSCRIPTION_GRACE_PERIOD_EXPIRATION);
      }

      await UserSubscriptionDal.updateSubscription(
        subscriptionInDB.id,
        subscriptionInDB.auto_renewal_date,
        subscriptionInDB.days_to_expire,
        invoiceFailed.status || 'failed',
        'inactive'
      );

      if (!invoiceFailed.payment_intent) {
        logger.warn(`No payment intent found for subscription: ${stripeSubscriptionId}, skipping retry logic.`);
        return;
      }

      const paymentIntent = await stripe.paymentIntents.retrieve(invoiceFailed.payment_intent);
      const failureCode = paymentIntent.last_payment_error?.code;
      const failureMessage = paymentIntent.last_payment_error?.message || 'No failure message provided.';

      if (failureCode) {
        logger.info(`Payment failed for ${stripeSubscriptionId}. Failure Code: ${failureCode}, Message: ${failureMessage}`);

        const failureActions = {
          insufficient_funds: {
            extendGrace: true,
            emailMessage: `Your payment failed due to insufficient funds. ${failureMessage}`,
            subject: 'Payment Failed: Insufficient Funds',
          },
          expired_card: {
            extendGrace: true,
            emailMessage: `Your payment failed due to an expired card. ${failureMessage}`,
            subject: 'Payment Failed: Expired Card',
          },
          card_declined: {
            extendGrace: false,
            emailMessage: `${failureMessage}`,
            subject: 'Payment Failed: Card Declined',
          },
          incorrect_cvc: {
            extendGrace: false,
            emailMessage: `${failureMessage}`,
            subject: 'Payment Failed: Incorrect CVC',
          },
          authentication_required: {
            extendGrace: false,
            emailMessage: `${failureMessage}`,
            subject: 'Payment Failed: Authentication Required',
          },
          processing_error: {
            extendGrace: false,
            emailMessage: `${failureMessage}`,
            subject: 'Payment Failed: Processing Error',
          },
        };

        const action = failureActions[failureCode] || {
          extendGrace: false,
          emailMessage: `Your payment failed due to an unknown issue (${failureCode}). Please check your payment details.`,
          subject: `Payment Failed: ${failureCode}`,
        };

        if (action.extendGrace && !subscriptionInDB.grace_period_active) {
          await this.extendSubscriptionGracePeriod(stripeSubscriptionId, failureCode, subscriptionInDB);
          logger.info(`Sent email for grace period start - Subscription: ${stripeSubscriptionId}`);
          sendEmailNotification(subscriptionInDB, userData, CONSTANTS.SUBSCRIPTION_GRACE_PERIOD_STARTED);
        }

        // Send email for payment failure
        EmailService.sendEmail({
          email: userData.email,
          subject: action.subject,
          body: action.emailMessage,
        });

      } else {
        logger.warn(`Unrecognized failure code for subscription: ${stripeSubscriptionId}. Manual review may be required.`);
      }

      const isPremium = await this.getUserPremiumSubscription(subscriptionInDB.user_id);
      await updateHearts({ userId: subscriptionInDB.user_id, isPremium });
      await PaymentDal.updateUserSubscription(subscriptionInDB.user_id, subscriptionInDB.subscription_id, isPremium);

    } catch (err) {
      logger.error(`Error in handleInvoicePaymentFailed: ${err.message}`, { error: err });
    }
  }


  static async extendSubscriptionGracePeriod(
    stripeSubscriptionId,
    reason,
    userSubscription,
  ) {
    try {
      logger.info(`Fetching subscription details for ID: ${stripeSubscriptionId}`);
      const subscription =
        await stripe.subscriptions.retrieve(stripeSubscriptionId);

      const gracePeriod = 16 * 24 * 60 * 60; // 16 days in seconds
      const newPeriodEnd = subscription.current_period_end + gracePeriod;

      logger.info(
        `Extending grace period for subscription ${stripeSubscriptionId} by 16 days. New period end: ${new Date(newPeriodEnd * 1000)}`
      );

      //**** */ Extend billing cycle instead of using *****//
      await stripe.subscriptions.update(subscription.id, {
        cancel_at: newPeriodEnd
      });

      logger.info(`Subscription updated with new cancel_at: ${newPeriodEnd}`);
      logger.info(
        `Extended cancellation for subscription ${subscription.id} until ${new Date(newPeriodEnd * 1000)}`
      );

      logger.info(`Updating grace period status in DB for subscription ID: ${userSubscription.subscription_id}`);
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

      logger.info(`Updating auto-renew status in DB for user ID: ${userSubscription.user_id}`);
      await UserSubscriptionDal.updateAutoRenewStatus(
        userSubscription.user_id,
        userSubscription.subscription_id,
        newPeriodEnd,
        false,
        null,
        daysToExpire,
      );

      logger.info(`Grace period extension process completed for subscription ID: ${stripeSubscriptionId}`);
    } catch (err) {
      logger.error(
        `Error in extendSubscriptionGracePeriod: ${err.message}`,
        err,
      );
    }
  }


  static async handleSubscriptionScheduleUpdated(schedule, previousPhases) {
    try {
      // logger.info('Schedule Payload:::', JSON.stringify(schedule));
      //const schedule = {"id":"sub_sched_1QuydBHwcqizzKbffdQPTQx5","object":"subscription_schedule","application":null,"canceled_at":null,"completed_at":null,"created":1740062608,"current_phase":{"end_date":1740141448,"start_date":1740134248},"customer":"cus_RoBNouDuRE3q9E","default_settings":{"application_fee_percent":null,"automatic_tax":{"disabled_reason":null,"enabled":false,"liability":null},"billing_cycle_anchor":"automatic","billing_thresholds":null,"collection_method":"charge_automatically","default_payment_method":null,"default_source":null,"description":null,"invoice_settings":{"account_tax_ids":null,"days_until_due":null,"issuer":{"type":"self"}},"on_behalf_of":null,"transfer_data":null},"end_behavior":"release","livemode":false,"metadata":{},"phases":[{"add_invoice_items":[],"application_fee_percent":null,"billing_cycle_anchor":null,"billing_thresholds":null,"collection_method":null,"coupon":null,"currency":"usd","default_payment_method":null,"default_tax_rates":[],"description":null,"discounts":[],"end_date":1740141448,"invoice_settings":null,"items":[{"billing_thresholds":null,"discounts":[],"metadata":{},"plan":"price_1QuW0zHwcqizzKbfQPrH6rxf","price":"price_1QuW0zHwcqizzKbfQPrH6rxf","quantity":1,"tax_rates":[]}],"metadata":{},"on_behalf_of":null,"proration_behavior":"create_prorations","start_date":1740134248,"transfer_data":null,"trial_end":null},{"add_invoice_items":[],"application_fee_percent":null,"billing_cycle_anchor":null,"billing_thresholds":null,"collection_method":null,"coupon":null,"currency":"usd","default_payment_method":null,"default_tax_rates":[],"description":null,"discounts":[],"end_date":1742560648,"invoice_settings":null,"items":[{"billing_thresholds":null,"discounts":[],"metadata":{},"plan":"price_1Qd9CvHwcqizzKbf8jWRlzVX","price":"price_1Qd9CvHwcqizzKbf8jWRlzVX","quantity":1,"tax_rates":[]}],"metadata":{},"on_behalf_of":null,"proration_behavior":"create_prorations","start_date":1740141448,"transfer_data":null,"trial_end":null}],"released_at":null,"released_subscription":null,"renewal_interval":null,"status":"active","subscription":"sub_1QuydBHwcqizzKbfqCMOpCsM","test_clock":null}
      logger.info(`Processing subscription schedule update for schedule ID: ${schedule.id}`);


      if (previousPhases) {
        logger.info(`Initial update detected for schedule ID: ${schedule.id}. No changes needed.`);
        return;
      }


      if (!schedule.subscription) {
        logger.error('No subscription ID in schedule:', schedule);
        return;
      }

      logger.info(`Fetching subscription details for ID: ${schedule.subscription}`);
      const subscriptionForInvoice = await stripe.subscriptions.retrieve(schedule.subscription);

      if (!subscriptionForInvoice) {
        logger.error(`Subscription not found for schedule ID: ${schedule.id}`);
        return;
      }

      const userId = subscriptionForInvoice.customer;
      logger.info(`Retrieving user subscription for user ID: ${userId} and schedule ID: ${schedule.id}`);
      const userSubscription = await UserSubscriptionDal.getUserSubscriptionByScheduleId(userId, schedule.id);

      if (userSubscription) {
        logger.info('User subscription::', JSON.stringify(userSubscription));
        logger.info(`User subscription found for ID: ${userSubscription.id}`);

        if (schedule.id === userSubscription.stripe_subscription_scheduled_id) {
          logger.info(`Schedule ID matches the stored scheduled subscription ID: ${schedule.id}`);

          const currentPeriodEndTimestamp = schedule?.phases[1]?.end_date;
          const currentPeriodEnd = currentPeriodEndTimestamp
            ? new Date(currentPeriodEndTimestamp * 1000)
            : null;

          logger.info(`New current period end date: ${currentPeriodEnd}`);

          const daysToExpire = getDaysToExpire(currentPeriodEndTimestamp);
          logger.info(`Days to expire calculated: ${daysToExpire}`);

          logger.info(`Updating user subscription in DB for subscription ID: ${userSubscription.id}`);
          await UserSubscriptionDal.updateSubscription(
            userSubscription.id,
            currentPeriodEnd,
            daysToExpire,
            schedule.status,
            'active',
          );

          //Remove that one which is not scheduled
          const previousSubscription = await UserSubscriptionDal.deleteSubscriptionsWithoutSchedule(userSubscription.user_id);
          await UserSubscriptionDal.deletePreviousSubscription(previousSubscription.id);
          //Enter that subscription into DB
          //Remove previous subscription from DB
          // const previousSubscription = userSubscription?.stripe_subscription_current_id;
          // if(previousSubscription){
          //   logger.info('Delete previous subscription:::');
          //   // await UserSubscriptionDal.deletePreviousSubscription(previousSubscription);
          //   // const releasedSchedule = await stripe.subscriptionSchedules.release(schedule.id);
          //   await stripe.subscriptions.cancel(previousSubscription);

          // console.log(releasedSchedule)
          // }

          logger.info(`Subscription updated successfully for subscription ID: ${userSubscription.id}`);
        } else {
          logger.info(`Subscription schedule has not been updated for schedule ID: ${schedule.id}`);
        }
      } else {
        logger.info(`No matching user subscription found for schedule ID: ${schedule.id}`);
      }
    } catch (err) {
      logger.error(`Error in handleSubscriptionScheduleUpdated: ${err.message}`, err);
    }
  }


  static async handleSubscriptionDeleted(deleteSubscription) {
    try {
      logger.info('Delete Subscription::', JSON.stringify(deleteSubscription))
      logger.info(`Processing subscription deletion for ID: ${deleteSubscription?.id}`);

      if (!deleteSubscription?.id) {
        logger.warn('No subscription ID provided in deleteSubscription event.');
        return;
      }

      logger.info(`Retrieving subscription from database for Stripe ID: ${deleteSubscription.id}`);
      const subscriptionDeletedDB = await UserSubscriptionDal.getSubscriptionByStripeId(deleteSubscription.id);

      if (!subscriptionDeletedDB) {
        logger.error(`Subscription not found in DB for Stripe ID: ${deleteSubscription.id}`);
        return;
      }

      logger.info(`Subscription found in DB: ${subscriptionDeletedDB.subscription_id}, User ID: ${subscriptionDeletedDB.user_id}`);

      const userData = await UserSubscriptionDal.getUserById(subscriptionDeletedDB.user_id);

      if (subscriptionDeletedDB.grace_period_active) {
        logger.info(`Grace period active. Sending notification for user ID: ${subscriptionDeletedDB.user_id}`);
        sendEmailNotification(
          subscriptionDeletedDB,
          userData,
          CONSTANTS.SUBSCRIPTION_GRACE_PERIOD_ENDED
        );
      }

      const { user_id, subscription_id } = subscriptionDeletedDB;

      logger.info(`Cancelling user subscription for user ID: ${user_id}, subscription ID: ${subscription_id}`);
      const canceledUserSubscription = await UserSubscriptionDal.cancelUserSubscription({
        user_id,
        subscription_id,
      });

      logger.info(`Logging subscription history for user ID: ${user_id}, subscription ID: ${subscription_id}`);
      const data = {
        user_id,
        subscription_id: canceledUserSubscription.subscription_id,
        subscription_date: new Date(),
        auto_renewal_date: canceledUserSubscription.auto_renewal_date || null,
        days_to_expire: canceledUserSubscription.days_to_expire || 0,
        stripe_customer_id: canceledUserSubscription.stripe_customer_id,
        stripe_subscription_id: canceledUserSubscription.stripe_subscription_id || '',
        stripe_subscription_status: 'inactive',
        stripe_payment_intent_id: canceledUserSubscription.stripe_payment_intent_id || '',
        status: 'deleted',
        stripe_payment_invoice: canceledUserSubscription.stripe_payment_invoice || '',
      };

      await UserSubscriptionHistoryDal.createUserSubscriptionHistory(data);
      logger.info(`Subscription history logged successfully for user ID: ${user_id}`);

      const customer = deleteSubscription.customer;
      logger.info(`Checking for other active subscriptions by customer ID: ${customer}`);
      const findByCustomerId = await UserSubscriptionDal.findByCustomerId(customer);

      if (findByCustomerId) {
        logger.info(`Active subscription found for customer ID: ${customer}, updating premium status.`);
        const isPremium = await this.getUserPremiumSubscription(findByCustomerId.user_id);

        await updateHearts({
          userId: findByCustomerId.user_id,
          isPremium,
        });

        await PaymentDal.updateUserSubscription(
          findByCustomerId.user_id,
          findByCustomerId.subscription_id,
          isPremium,
        );

        logger.info(`User premium status updated for user ID: ${findByCustomerId.user_id}`);
      } else {
        logger.info(`No active subscription found for user ID: ${user_id}, switching to free subscription.`);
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

        logger.info(`User switched to free subscription for user ID: ${user_id}`);

        // Make platform null as payment was deleted
        await UserSubscriptionDal.updateUserSubscriptionPlatform(user_id, null);
        logger.info(`Platform reset to null for user ID: ${user_id}`);

        sendEmailNotification(
          subscriptionDeletedDB,
          userData,
          CONSTANTS.SUBSCRIPTION_EXPIRED
        );

        logger.info(`Subscription expiration notification sent for user ID: ${user_id}`);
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
}

module.exports = { StripeService };

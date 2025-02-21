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

      await this.cancelSubscriptionAtPeriodEnd(stripeSubscription.id);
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
          current_period_end: schedule.phases[1].end_date,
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

  static async cancelSubscriptionAtPeriodEnd(subscriptionId) {
    try {
      return await stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true,
      });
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
  ) {
    try {
      const newStartDate = subscription.current_period_end - 2 * 60 * 60;
      const schedule = await stripe.subscriptionSchedules.create({
        customer: subscription.customer, // Link the schedule to the customer
        start_date: newStartDate, // Start the schedule before 2 hours
        end_behavior: 'release', // Keep the subscription active after the schedule ends
        phases: [
          {
            // Phase 1: Continue the current monthly subscription
            items: [
              {
                price: subscription.items.data[0].price.id, // Current plan price ID
                quantity: subscription.items.data[0].quantity, // Same quantity as the current subscription
              },
            ],
            end_date: subscription.current_period_end, // End of the plan (e.g., Dec 30)
          },
          {
            // Phase 2: Transition to the upgraded plan
            items: [
              {
                price: upgradeDownGradePriceId, // upgraded plan price ID
                quantity: subscription.items.data[0].quantity, // Same quantity
              },
            ],
          },
        ],
      });
      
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

  static async cancelSubscriptionSchedule(scheduleId) {
    try {
      const canceledSchedule =
        await stripe.subscriptionSchedules.cancel(scheduleId);
      return canceledSchedule;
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
      const canceledUserIncompleteSuscription = await UserSubscriptionDal.deleteSubscription(userSubscription.id,userSubscription.stripe_subscription_id);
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
      logger.info('Event:', event);
      logger.info('Type', event.type);
      switch (event.type) {
        case 'invoice.created':
          logger.info('Invoice Created Event');
          await this.handleInvoiceCreated(event.data.object);

          break;

          case 'invoice.payment_succeeded':
          logger.info('Invoice Payment Succeded Event');
          await this.handleInvoicePaymentSucceeded(event.data.object);
          break;

        case 'invoice.payment_failed':
          logger.info('Invoice Payment Failed Event');
          await this.handleInvoicePaymentFailed(event.data.object);
          break;

        // case 'customer.subscription.trial_will_end':
        //   logger.info('Customer Subscription Trial Will End');
        //   await this.handleSubscriptionTrialWillEnd(event.data.object);
        //   break;
        case 'subscription_schedule.updated':
          logger.info('Subscription Schedule Event');
          await this.handleSubscriptionScheduleUpdated(event.data.object);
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

  static async handleInvoiceCreated(invoiceCreated) {
    try {
      if (!invoiceCreated?.subscription) return;
      const stripeSubscription = await stripe.subscriptions.retrieve(
        invoiceCreated.subscription,
      );

      if (stripeSubscription) {
        let currentPeriodEndTimestamp = null;
        let status = stripeSubscription.status;
        if (stripeSubscription.schedule) {
          const schedule = await stripe.subscriptionSchedules.retrieve(
            stripeSubscription.schedule,
          );
          status = 'pending';
          if (schedule?.phases && schedule.phases.length > 1) {
            currentPeriodEndTimestamp = schedule.phases[1]?.end_date;
          }
        } else {
          currentPeriodEndTimestamp =
            stripeSubscription?.current_period_end || null;
        }

        const currentPeriodEnd = currentPeriodEndTimestamp
          ? new Date(currentPeriodEndTimestamp * 1000)
          : null;

        const daysToExpire = getDaysToExpire(currentPeriodEndTimestamp);
        await UserSubscriptionDal.updateScheduledSubscriptionInvoice(
          invoiceCreated.id,
          stripeSubscription.id,
          status,
          currentPeriodEnd,
          daysToExpire,
        );
      }
    } catch (err) {
      logger.error(`Error in handleInvoiceCreated: ${err.message}`, err);
    }
  }

  static async handleInvoicePaymentSucceeded(successfulInvoice) {
    try {
      // For testing
     // let successfulInvoice = {subscription: "sub_1QuVMgHwcqizzKbfJPoZypRt", status: "paid"};
      if (!successfulInvoice.subscription) return;
      const subscriptionByStripeId =
        await UserSubscriptionDal.getSubscriptionByStripeId(
          successfulInvoice.subscription,
        );

      if (subscriptionByStripeId) {
        const stripeSubscription = await stripe.subscriptions.retrieve(
          successfulInvoice?.subscription,
        );
        await UserSubscriptionDal.setSubscriptionStripeStatus(
          successfulInvoice.status,
          successfulInvoice.subscription,
        );
        const userSubscription = subscriptionByStripeId;

        if (successfulInvoice.status === CONSTANTS.PAID) {
          //updates the platform and renewal expired dateson new paid payment
          await UserSubscriptionDal.updateUserSubscriptionPlatform(
            userSubscription.user_id,
            'web',
          );

          if (userSubscription.grace_period_active) {
            await this.removeSubscriptionCancellation(
              userSubscription,
              successfulInvoice,
              stripeSubscription,
            );
          } else{
            await this.updateSubscriptionDetails(
              userSubscription,
              stripeSubscription,
            );
          }

          const userPaymentMethod = await PaymentDal.getUserPaymentMethods(
            userSubscription.user_id,
          );

          let paymentIntent = {};
          if (successfulInvoice.payment_intent) {
            paymentIntent = await stripe.paymentIntents.retrieve(
              successfulInvoice.payment_intent,
            );
          }

          const userPaymentData = {
            user_id: userSubscription.user_id,
            subscription_id: userSubscription.subscription_id,
            amount: successfulInvoice.amount_paid / 100, // Convert amount to dollars (Stripe uses cents)
            currency: successfulInvoice.currency || '',
            description: paymentIntent?.description || '', // Description from payment intent, if available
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
          await PaymentDal.createUserPayment(userPaymentData);
          // Update the user subscription in the payment database
          const isPremium = await this.getUserPremiumSubscription(
            userSubscription.user_id,
          );
          await updateHearts({
            userId: userSubscription.user_id,
            isPremium,
          });
          await PaymentDal.updateUserSubscription(
            userSubscription.user_id,
            userSubscription.subscription_id,
            isPremium,
          );
          const userData = await UserSubscriptionDal.getUserById(
            userSubscription.user_id,
          );
          if (successfulInvoice.billing_reason === 'subscription_create') {
            logger.info('Send Email of subscription buy');
            await sendEmailNotification(
              userSubscription,
              userData,
              CONSTANTS.SUBSCRIPTION_PAID
            );
          } else if (
            successfulInvoice.billing_reason === 'subscription_cycle'
          ) {
            logger.info('Send Email of subscription renew');
            await sendEmailNotification(
              userSubscription,
              userData,
              CONSTANTS.SUBSCRIPTION_RENEW
            );
          }
        }
      }
    } catch (err) {
      logger.error(
        `Error in handleInvoicePaymentSucceeded: ${err.message}`,
        err,
      );
    }
  }

  static async removeSubscriptionCancellation(
    userSubscription,
    successfulInvoice,
    stripeSubscription,
  ) {
    const updatedSubscription = await stripe.subscriptions.update(
      successfulInvoice.subscription,
      {
        cancel_at: null,
      },
    );
    const currentPeriodEndTimestamp =
      stripeSubscription?.current_period_end || null;
    const currentPeriodEnd = currentPeriodEndTimestamp
      ? new Date(currentPeriodEndTimestamp * 1000)
      : null;

    logger.info('Subscription cancellation removed:', updatedSubscription);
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
    const expired_date = stripeSubscription?.current_period_end;
    const auto_renewal_date = expired_date ? new Date(expired_date * 1000) : null;
    const daysToExpire = getDaysToExpire(expired_date);

    await UserSubscriptionDal.updateAutoRenewStatus(
      userSubscription.user_id,
      userSubscription.subscription_id,
      expired_date,
      true,
      auto_renewal_date,
      daysToExpire,
    );
  }

  static async updateGracePeriodDefaultState(
    userSubscription,
    successfulInvoice,
  ) {
    //Once payment is successfull reset grace period to it's original state
    await UserSubscriptionDal.updateGracePeriodStatus(
      userSubscription.subscription_id,
      false,
      null,
      '',
      'active',
      userSubscription.auto_renewal_date,
      successfulInvoice.status,
    );
  }

  static async handleInvoicePaymentFailed(invoiceFailed) {
    try {
       // For testing
      //let invoiceFailed = {subscription: "sub_1QuTOzHwcqizzKbf7lu6xnFL", payment_intent: invoiceFailed_.payment_intent};
      const stripeSubscriptionId = invoiceFailed?.subscription;

      if (!stripeSubscriptionId) {
        logger.error('Subscription does not exist');
        return;
      }
      const subscriptionForInvoiceFailed =
        await stripe.subscriptions.retrieve(stripeSubscriptionId);

      if (!subscriptionForInvoiceFailed) {
        logger.error(`Subscription not found for invoice failed: ${stripeSubscriptionId}` );
        return;
      }

      const subscriptionInDB =
        await UserSubscriptionDal.getSubscriptionByStripeId(
          stripeSubscriptionId,
        );
      if (!subscriptionInDB) {
        logger.error(`Subscription not found in DB: ${stripeSubscriptionId}`);
        return;
      }
      const userData = await UserSubscriptionDal.getUserById(subscriptionInDB.user_id);

      //** Stripe retries the payment and we already in grace period 
      if(subscriptionInDB.grace_period_active){
          
        logger.info('Send Email for grace period expration');
        await sendEmailNotification(
          subscriptionInDB,
          userData,
          CONSTANTS.SUBSCRIPTION_GRACE_PERIOD_EXPIRATION
        );
      }

      await UserSubscriptionDal.updateSubscription(
        subscriptionInDB.id,
        subscriptionInDB.auto_renewal_date,
        subscriptionInDB.days_to_expire,
        invoiceFailed.status || 'failed',
        'inactive',
      );

      if (!invoiceFailed.payment_intent) {
        logger.warn('No payment intent found, skipping retry logic.');
        return;
      }

      const paymentIntent = await stripe.paymentIntents.retrieve(
        invoiceFailed.payment_intent,
      );
      const failureCode = paymentIntent.last_payment_error?.code;
      const failureMessage = paymentIntent.last_payment_error?.message;
      if (failureCode) {
        logger.info(`Payment failed with failure code: ${failureCode}`);
        logger.info(`Failure message: ${failureMessage}`);

        const failureActions = {
          insufficient_funds: {
            extendGrace: true,
            emailMessage: `Your payment failed due to insufficient funds. ${failureMessage}`,
            subject: 'Payment Failed: Insufficient Funds',
          },
          expired_card: {
            extendGrace: true,
            emailMessage: `Your payment failed due to . ${failureMessage}`,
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
          emailMessage: `Your payment failed due to an unknown issue: ${failureCode}. Please check your payment details.`,
          subject: `Payment Failed: ${failureCode}`,
        };
       
        if (action.extendGrace && !subscriptionInDB.grace_period_active) {
          await this.extendSubscriptionGracePeriod(
            stripeSubscriptionId,
            failureCode,
            subscriptionInDB,
          );
          logger.info('Send Email for grace period start');
          await sendEmailNotification(
            subscriptionInDB,
            userData,
            CONSTANTS.SUBSCRIPTION_GRACE_PERIOD_STARTED
          );
        }

        //Send Emails for oher failures
        await EmailService.sendEmail({
          email: userData.email,
          subject: action.subject,
          body: action.emailMessage,
        });
      } else {
        logger.warn(
          `Unrecognized failure code: ${failureCode}. Manual review may be required.`,
        );
      }

      const isPremium = await this.getUserPremiumSubscription(
        subscriptionInDB.user_id,
      );
      await updateHearts({
        userId: subscriptionInDB.user_id,
        isPremium,
      });

      await PaymentDal.updateUserSubscription(
        subscriptionInDB.user_id,
        subscriptionInDB.subscription_id,
        isPremium,
      );
    } catch (err) {
      logger.error(`Error in handleInvoicePaymentFailed: ${err.message}`, err);
    }
  }

  static async extendSubscriptionGracePeriod(
    stripeSubscriptionId,
    reason,
    userSubscription,
  ) {
    try {
      const subscription =
        await stripe.subscriptions.retrieve(stripeSubscriptionId);
      const gracePeriod = 16 * 24 * 60 * 60; // 16 days in seconds
      const newPeriodEnd = subscription.current_period_end + gracePeriod;

      //**** */ Extend billing cycle instead of using *****//
      const updatedSubscription = await stripe.subscriptions.update(subscription.id, {
        cancel_at: newPeriodEnd
    });

      logger.info(`Extended Subscription:`, updatedSubscription);
      logger.info(
        `Extended cancellation for subscription ${subscription.id} until ${new Date(newPeriodEnd * 1000)}`,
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
      await UserSubscriptionDal.updateAutoRenewStatus(
        userSubscription.user_id,
        userSubscription.subscription_id,
        newPeriodEnd,
        false,
        null,
        daysToExpire,
      );
    } catch (err) {
      logger.error(
        `Error in extendSubscriptionGracePeriod: ${err.message}`,
        err,
      );
    }
  }

  static async handleSubscriptionTrialWillEnd(trialEnd) {
    try {
      if (!trialEnd.id) return;
      const subscriptionForTrialEnd = await stripe.subscriptions.retrieve(
        trialEnd?.id,
      );
      const subscriptionForTrialEndDB =
        await UserSubscriptionDal.getSubscriptionByStripeId(
          subscriptionForTrialEnd?.id,
        );
      if (!subscriptionForTrialEnd) {
        logger.error(
          'Subscription not found for trial end:',
          subscriptionForTrialEnd,
        );
        return;
      }
      if (!subscriptionForTrialEndDB) {
        logger.error(
          'Subscription not found for trial end In DB:',
          subscriptionForTrialEndDB.id,
        );
        return;
      }

      await UserSubscriptionDal.setSubscriptionStripeStatus(
        subscriptionForTrialEnd.status,
        subscriptionForTrialEndDB.stripe_subscription_id,
      );

      if (subscriptionForTrialEnd) {
        const currentPeriodEndTimestamp =
          subscriptionForTrialEnd?.current_period_end || null;
        const currentPeriodEnd = currentPeriodEndTimestamp
          ? new Date(currentPeriodEndTimestamp * 1000)
          : null;

        const daysToExpire = getDaysToExpire(currentPeriodEndTimestamp);

        await UserSubscriptionDal.updateSubscription(
          subscriptionForTrialEndDB.id,
          currentPeriodEnd,
          daysToExpire,
          trialEnd.status,
          'ontrial',
        );
        //Email User about the end
      } else {
        logger.info(
          'No matching user subscription found for this schedule ID.',
        );
      }
    } catch (err) {
      logger.error(
        `Error in handleSubscriptionTrialWillEnd: ${err.message}`,
        err,
      );
    }
  }

  static async handleSubscriptionScheduleUpdated(schedule) {
    try {
      if (!schedule.subscription) {
        logger.error('No subscription ID in schedule:', schedule);
        return;
      }

      const subscriptionForInvoice = await stripe.subscriptions.retrieve(
        schedule.subscription,
      );
      if (!subscriptionForInvoice) {
        logger.error('Subscription not found for schedule:', schedule);
        return;
      }

      const userId = subscriptionForInvoice.customer;
      const userSubscription =
        await UserSubscriptionDal.getUserSubscriptionByScheduleId(
          userId,
          schedule.id,
        );

      if (userSubscription) {
        if (schedule.id === userSubscription.stripe_subscription_scheduled_id) {
          const currentPeriodEndTimestamp = schedule?.current_phase?.end_date;
          const currentPeriodEnd = currentPeriodEndTimestamp
            ? new Date(currentPeriodEndTimestamp * 1000)
            : null;

          const daysToExpire = getDaysToExpire(currentPeriodEndTimestamp);

          await UserSubscriptionDal.updateSubscription(
            userSubscription.id,
            currentPeriodEnd,
            daysToExpire,
            schedule.status,
            'active',
          );
          // const isPremium = await this.getUserPremiumSubscription(
          //   userSubscription.user_id,
          // );
          // await updateHearts({
          //   userId: userSubscription.user_id,
          //   isPremium,
          // });
          // await PaymentDal.updateUserSubscription(
          //   userSubscription.user_id,
          //   userSubscription.subscription_id,
          //   isPremium,
          // );
          //Todo Required discussion on this
          // await UserSubscriptionDal.updateUserSubscriptionPlatform(userSubscription.user_id, 'web');
        } else {
          logger.info('Subscription schedule has not been updated.');
        }
      } else {
        logger.info(
          'No matching user subscription found for this schedule ID.',
        );
      }
    } catch (err) {
      logger.error(
        `Error in handleSubscriptionScheduleUpdated: ${err.message}`,
        err,
      );
    }
  }

  static async handleSubscriptionDeleted(deleteSubscription) {
    try {
      if (!deleteSubscription?.id) return;

      // Retrieve the subscription from the database
      const subscriptionDeletedDB =
        await UserSubscriptionDal.getSubscriptionByStripeId(
          deleteSubscription.id,
        );
      if (!subscriptionDeletedDB) {
        logger.error('Subscription not found in DB:', subscriptionDeletedDB);
        return;
      }
      const userData = await UserSubscriptionDal.getUserById(subscriptionDeletedDB.user_id);
      if(subscriptionDeletedDB.grace_period_active){
        await sendEmailNotification(
          subscriptionDeletedDB,
          userData,
          CONSTANTS.SUBSCRIPTION_GRACE_PERIOD_ENDED
        );
      }

      const { user_id, subscription_id } = subscriptionDeletedDB;

      // Cancel the user's subscription
      const canceledUserSubscription =
        await UserSubscriptionDal.cancelUserSubscription({
          user_id,
          subscription_id,
        });

      // Log subscription history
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

      // Update user subscription status
      const customer = deleteSubscription.customer;
      const findByCustomerId =
        await UserSubscriptionDal.findByCustomerId(customer);

      if (findByCustomerId) {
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
      } else {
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
        //Make platform to null as payment deleted
        await UserSubscriptionDal.updateUserSubscriptionPlatform(user_id, null);
        await sendEmailNotification(
          subscriptionDeletedDB,
          userData,
          CONSTANTS.SUBSCRIPTION_EXPIRED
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
}

module.exports = { StripeService };

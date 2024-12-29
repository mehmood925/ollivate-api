require('dotenv').config();
const stripe = require('stripe')(process.env.STRIPE_TEST_KEY);
const { PaymentDal } = require('../dal/userPaymentDal');
const { SubscriptionDal } = require('../dal/subscriptions');
const { UserSubscriptionDal } = require('../dal/userSubscriptionDal');

const {
  UserSubscriptionHistoryDal,
} = require('../dal/userSubscriptionHistory');

class StripeService {
  static async createOrRetrieveCustomer({
    email,
    name,
    meta_data,
    payment_method_id,
  }) {
    try {
      let customer = await stripe.customers.list({
        email,
        limit: 1,
      });

      if (customer.data.length > 0) {
        return customer.data[0];
      } else {
        return await stripe.customers.create({
          email,
          name,
          metadata: meta_data,
          payment_method: payment_method_id,
          invoice_settings: { default_payment_method: payment_method_id },
        });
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

  static async createPayment({
    email,
    name,
    payment_method_id,
    meta_data,
    price_id,
    product_id,
    subscription_id,
  }, user) {
    try {
      const { card_type, card, card_last4, exp_month, exp_year } = meta_data;
      const subscriptionFromDb =
        await SubscriptionDal.getSubscriptionByStripeIds({
          product_id,
          price_id,
        });

      if (!subscriptionFromDb && subscriptionFromDb.id !== subscription_id) {
        throw new Error("Subscription doesn't esist in DB");
      }

      const customer = await this.createOrRetrieveCustomer({
        email,
        name,
        meta_data,
        payment_method_id,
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
      const user_id = user.id;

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
        payment_method_id

      });

      await this.persistSubscriptionDetails({
        user_id,
        customer,
        stripe_subscription,
        subscription_id: subscriptionFromDb.id,
        stripe_payment_intent_id: payment_intent.id,
        status: 'inactive',
        stripe_payment_invoice: stripe_subscription?.latest_invoice?.id,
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
      console.error('Error checking active subscriptions:', error);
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
    payment_method_id

  }) {
    try {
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
        status: 'inactive',
        stripe_payment_intent_id: payment_intent_id,
        type: 'card'
      };



      const userPaymentMethod = await PaymentDal.createUserPaymentMethod(userPaymentMethodData);
      const userPaymentData = {
        user_id,
        subscription_id,
        amount,
        currency,
        description: '',
        status: 'inactive',
        failed_reason: '',
        user_payment_method_id: userPaymentMethod.id,
        stripe_payment_method_id: payment_method_id, //Replace it with stripe payment id
        stripe_payment_invoice,
        stripe_payment_intent_id,
        stripe_payment_customer_id,
        stripe_payment_subscription_id
      }
      const userPayment = await PaymentDal.createUserPayment(userPaymentData);
      return userPayment;
    } catch (error) {
      console.error('Error persisting payment method details:', error);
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
  }) {
    try {
      const currentPeriodEndTimestamp = stripe_subscription.current_period_end;
      const currentPeriodEnd = currentPeriodEndTimestamp
        ? new Date(currentPeriodEndTimestamp * 1000)
        : null;

      const daysToExpire = currentPeriodEndTimestamp
        ? Math.ceil(
          (currentPeriodEndTimestamp * 1000 - Date.now()) /
          (1000 * 60 * 60 * 24),
        )
        : null;

      const data = {
        user_id,
        subscription_id: subscription_id,
        subscription_date: new Date(),
        auto_renewal_date: currentPeriodEnd,
        days_to_expire: daysToExpire,
        stripe_customer_id: customer.id,
        stripe_subscription_id: stripe_subscription.id,
        stripe_subscription_status: stripe_subscription.status,
        stripe_payment_intent_id,
        status,
        stripe_payment_invoice,
      };
      await UserSubscriptionDal.createUserSubscription(data);
      await UserSubscriptionHistoryDal.createUserSubscriptionHistory(data);
    } catch (error) {
      console.error('Error persisting subscription details:', error);
      throw new Error('Failed to save subscription details in the database.');
    }
  }

  static async handleConfirmPayment({ confirmation_id }, user) {
    try {
      const user_id = user.id;
      const payment_intent_id = confirmation_id;
      const activatedUserSuscription =
        await UserSubscriptionDal.activateUserSubscription({
          user_id,
          payment_intent_id,
        });
      const data = {
        user_id,
        subscription_id: activatedUserSuscription.subscription_id,
        subscription_date: new Date(),
        auto_renewal_date: activatedUserSuscription.auto_renewal_date,
        days_to_expire: activatedUserSuscription.days_to_expire,
        stripe_customer_id: activatedUserSuscription.stripe_customer_id,
        stripe_subscription_id: activatedUserSuscription.stripe_subscription_id,
        stripe_subscription_status: activatedUserSuscription.stripe_subscription_status,
        stripe_payment_intent_id: activatedUserSuscription.stripe_payment_intent_id,
        status: activatedUserSuscription.status,
        stripe_payment_invoice: activatedUserSuscription.stripe_payment_invoice,
      };
      await UserSubscriptionHistoryDal.createUserSubscriptionHistory(data);
      await PaymentDal.updateUserPaymentStatusByUserIdAndPaymentIntent(
        {
          user_id,
          payment_intent_id: activatedUserSuscription.stripe_payment_intent_id,
          status: 'active'
        })
      await PaymentDal.updateUserPaymentStatus({ status: 'active', failed_reason: '', user_id, stripe_payment_intent_id: activatedUserSuscription.stripe_payment_intent_id })
      return activatedUserSuscription
    } catch (error) {
      throw new Error(error.message);
    }
  }

  // static async handleUpdateSubscription({upgrade_downgrade_subscription_id}, user){
  //   try{
  //     const getsPlanToUpgradedSubscription = await SubscriptionDal.getSubscriptionById(upgrade_downgrade_subscription_id);
  //     const userAlreadyBookedSubscription = await UserSubscriptionDal.getUserSubscriptionByUserId(user.id);
  //     if(userAlreadyBookedSubscription){
  //       const stripeSubscription = await stripe.subscriptions.retrieve(userAlreadyBookedSubscription.stripe_subscription_id);
  //       if(stripeSubscription.customer === userAlreadyBookedSubscription.stripe_customer_id){
  //         console.log("USER SUBSCRIPTION:::", userAlreadyBookedSubscription);
  //         console.log("STRIPE SUBSCRIPTION:::", stripeSubscription);
  //         if(stripeSubscription.status === userAlreadyBookedSubscription.status){
  //           try{
  //             await stripe.subscriptions.update(stripeSubscription.id, {
  //               cancel_at_period_end: true,
  //             });
  //           }
  //           catch(error){
  //             console.error("'Error in cancel subscription at period end'", error);
  //             throw new Error("'Error in cancel subscription at period end'");
  //           }

  //           await this.createSubscriptionSchedule(stripeSubscription, getsPlanToUpgradedSubscription.stripe_price_id);
  //         }
  //         else {
  //           console.error("'Error stripe subscription status doesn't matches with the DB status'", error);
  //           throw new Error("'Error stripe subscription status doesn't matches with the DB status'");
  //         }

  //       }
  //       else {
  //         console.error('Error not able to gets the customer', error);
  //         throw new Error('Failed to rretrieve the customer');
  //       }

  //       return
  //     }

  //     else {
  //       console.error('Error in upgrading subscription:', error);
  //       throw new Error('Failed to upgrade subscription in the database.');
  //     }

  //   }
  //   catch(error){
  //     console.error('Error in upgrading subscription:', error);
  //     throw new Error('Failed to upgrade subscription in the database.');
  //   }
  // }


  static async handleUpdateSubscription({ upgrade_downgrade_subscription_id }, user) {
    try {
      const planToUpgrade = await this.getPlanToUpgrade(upgrade_downgrade_subscription_id);
      const userSubscription = await this.getUserSubscription(user.id);

      const stripeSubscription = await this.validateStripeCustomer(userSubscription, userSubscription.stripe_subscription_id);

      await this.cancelSubscriptionAtPeriodEnd(stripeSubscription.id);
      await this.createSubscriptionSchedule(stripeSubscription, planToUpgrade.stripe_price_id);
    } catch (error) {
      console.error('Error in upgrading subscription:', error);
      throw new Error('Failed to upgrade subscription.');
    }
  }

  static async getPlanToUpgrade(subscriptionId) {
    try {
      return await SubscriptionDal.getSubscriptionById(subscriptionId);
    } catch (error) {
      console.error('Error in retrieving subscription plan:', error);
      throw new Error('Failed to retrieve the subscription plan.');
    }
  }

  static async getUserSubscription(userId) {
    try {
      const subscription = await UserSubscriptionDal.getUserSubscriptionByUserId(userId);
      if (!subscription) {
        throw new Error('User does not have an active subscription to upgrade.');
      }
      return subscription;
    } catch (error) {
      console.error('Error in retrieving user subscription:', error);
      throw new Error('Failed to retrieve user subscription.');
    }
  }

  static async validateStripeCustomer(userSubscription, stripeSubscriptionId) {
    try {
      const stripeSubscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
      if (stripeSubscription.customer !== userSubscription.stripe_customer_id) {
        throw new Error('Stripe customer ID does not match the database record.');
      }

      if (stripeSubscription.status !== userSubscription.status) {
        throw new Error("Stripe subscription status doesn't match the database status.");
      }

      return stripeSubscription;
    } catch (error) {
      console.error('Error in validating Stripe customer:', error);
      throw new Error('Failed to validate Stripe customer.');
    }
  }

  static async cancelSubscriptionAtPeriodEnd(subscriptionId) {
    try {
      await stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true,
      });
    } catch (error) {
      console.error('Error in canceling subscription at period end:', error);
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

      const schedule = await stripe.subscriptionSchedules.create({
        customer: subscription.customer, // Link the schedule to the customer
        start_date: 'now', // Start the schedule immediately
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
            ]
          },
        ],
      });

      return schedule;
    } catch (error) {
      console.error('Error creating subscription schedule:', error);
      throw error;
    }
  }
}
module.exports = { StripeService };

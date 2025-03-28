const { PackagesDal } = require('../dal/packages');
const { logger } = require('../utils/logger');
const { PaymentDal } = require('../dal/userPaymentDal');
const { StripeService } = require('../service/createPayment');
const { UserSubscriptionDal } = require('../dal/userSubscription');

const { CONSTANTS } = require('../constant/constant');
const { BaseTransactionDal } = require('../dal/baseTransaction');
const stripe = require('stripe')(process.env.STRIPE_TEST_KEY);

class PackagesService {
  static async listPackages(user_id) {
    logger.info('USER ID:::', user_id);
    const packages = await PackagesDal.listPackagesWithUser({ user_id });
    logger.info('Packages:::', packages);
    return packages;
  }

  static async buyCoins(user, data) {
    // Start a transaction
    const client = await BaseTransactionDal.beginTransaction();
    try {
      logger.info('***** USER ID ****');
      logger.info(user.id);
      logger.info('***** Coins Data *****');
      logger.info(data);

      const { price_id } = data;
      const user_id = user.id;



      const userPaymentMethod = await PaymentDal.getUserPaymentMethods(user_id);
      const userData = await UserSubscriptionDal.getUserById(user_id);
      const { email, first_name, last_name } = userData;
      const name = `${first_name} ${last_name}`;

      const customer = await StripeService.createOrRetrieveCustomer({
        email,
        name,
        meta_data: data.meta_data,
        payment_method_id: userPaymentMethod?.stripe_payment_method_id,
        user_id,
      });

      const { card_type, card, exp_month, exp_year, type } = userPaymentMethod.metadata;
      const price = await stripe.prices.retrieve(price_id);
      const { credits, id: package_id } = await PackagesDal.getPackageByPriceId(price_id);
      const amountInCoins = price.unit_amount / 100;

      const paymentIntent = await stripe.paymentIntents.create({
        amount: price.unit_amount,
        currency: price.currency,
        customer: customer.id,
        payment_method: userPaymentMethod?.stripe_payment_method_id,
        confirm: true,
        automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
        metadata: { product: 'coins', price_id: price_id },
      });

      if (paymentIntent.status !== CONSTANTS.SUCCESS_COINS) {
        await BaseTransactionDal.rollbackTransaction(client);
        return { success: false, requires_action: true, client_secret: paymentIntent.client_secret };
      }

      // **Update user_credit after successful payment**
      if (paymentIntent.status === CONSTANTS.SUCCESS_COINS) {
        await StripeService.persistPaymentMethodDetails({
          user_id,
          payment_intent_id: paymentIntent.id,
          card_type,
          card,
          exp_month,
          exp_year,
          payment_method_id: userPaymentMethod.stripe_payment_method_id,
          getActiveCardPayment: userPaymentMethod,
          type: type || 'card',
        });

        const userPaymentData = {
          user_id,
          subscription_id: null,
          amount: amountInCoins,
          currency: price.currency || '',
          description: paymentIntent?.description || 'successfully bought coins',
          status: 'paid',
          user_payment_method_id: userPaymentMethod.id,
          failed_reason: '',
          stripe_payment_method_id: userPaymentMethod?.stripe_payment_method_id || '',
          stripe_payment_invoice: '',
          stripe_payment_intent_id: paymentIntent?.id || '',
          stripe_payment_customer_id: paymentIntent?.customer,
          stripe_payment_subscription_id: '',
          package_id,
        };

        logger.info('Creating user payment record:', JSON.stringify(userPaymentData));
        await PaymentDal.createUserPayment(userPaymentData, client); // Pass client for transaction

        await UserSubscriptionDal.incrementUserCredit(user_id, credits, package_id, client); // Pass client for transaction
        logger.info(`User credit updated: +${credits} for User ID: ${user_id}`);
      }
      await BaseTransactionDal.commitTransaction(client);
      return paymentIntent;
    } catch (error) {
      await BaseTransactionDal.rollbackTransaction(client);
      logger.error('Error in buyCoins:', error);
      throw error;
    } finally {
      if (client && !client._ending) {
        client.release();
      }

    }
  }





}
module.exports = { PackagesService };

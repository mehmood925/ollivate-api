const { PackagesDal } = require('../dal/packages');
const { logger } = require('../utils/logger');
const { PaymentDal } = require('../dal/userPaymentDal');
const { StripeService } = require('../service/createPayment');
const { UserSubscriptionDal } = require('../dal/userSubscription');

const { CONSTANTS } = require('../constant/constant');
const { BaseTransactionDal } = require('../dal/baseTransaction');
const { dateFormat } = require('../utils/common');
const { UserDal } = require('../dal');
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

      const { payment_method_id, meta_data, price_id } = data
      const user_id = user.id;
       const userData = await UserSubscriptionDal.getUserById(user_id);
      const { first_name, last_name, card_last4 } = meta_data;
      const name = `${first_name} ${last_name}`;

      const getActiveCardPayment =
        await PaymentDal.getUserActivePaymentMethodByCardLast4(
          card_last4,
          user_id,
        );

      const customer = await StripeService.createOrRetrieveCustomer({
        email: userData.email,
        name,
        meta_data,
        payment_method_id:
          getActiveCardPayment?.stripe_payment_method_id || payment_method_id,
        user_id,
      });
  


      const { card_type, card, exp_month, exp_year, type } = meta_data;
      const price = await stripe.prices.retrieve(price_id);
      const { credits, id: package_id } =
        await PackagesDal.getPackageByPriceId(price_id);
      const amountInCoins = price.unit_amount / 100;

      const paymentIntent = await stripe.paymentIntents.create({
        amount: price.unit_amount,
        currency: price.currency,
        customer: customer.id,
        payment_method: payment_method_id,
        confirm: true,
        automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
        metadata: { product: 'coins', price_id: price_id },
      });
      await StripeService.persistPaymentMethodDetails({
        user_id,
        payment_intent_id: paymentIntent.id,
        card_type,
        card,
        exp_month,
        exp_year,
        card_last4,
        payment_method_id: payment_method_id,
        getActiveCardPayment,
        type: type || 'card',
      });

      if (paymentIntent.status !== CONSTANTS.SUCCESS_COINS) {
        await BaseTransactionDal.rollbackTransaction(client);
        return {
          success: false,
          requires_action: true,
          client_secret: paymentIntent.client_secret,
        };
      }

      // **Update ce_coins after successful payment**
      if (paymentIntent.status === CONSTANTS.SUCCESS_COINS) {
        
       
        const userPaymentMethod = await PaymentDal.getUserPaymentMethods(user_id);
        const userPaymentData = {
          user_id,
          subscription_id: 1,
          amount: amountInCoins,
          currency: price.currency || '',
          description:
            paymentIntent?.description || 'successfully bought coins',
          status: 'paid',
          user_payment_method_id: userPaymentMethod.id,
          failed_reason: '',
          stripe_payment_method_id:
            userPaymentMethod?.stripe_payment_method_id || '',
          stripe_payment_invoice: '',
          stripe_payment_intent_id: paymentIntent?.id || '',
          stripe_payment_customer_id: paymentIntent?.customer,
          stripe_payment_subscription_id: '',
          package_id,
        };

        logger.info(
          'Creating user payment record:',
          JSON.stringify(userPaymentData),
        );
        await PaymentDal.createUserPayment(userPaymentData, client); // Pass client for transaction

        await UserSubscriptionDal.incrementUserCredit(
          user_id,
          credits,
          package_id,
          client,
        ); // Pass client for transaction
        logger.info(`User credit updated: +${credits} for User ID: ${user_id}`);
      }
      const response = await PackagesDal.getUserCredits(user_id);
      await BaseTransactionDal.commitTransaction(client);
      return {userCredits: response.ce_coins, paymentIntent};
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

  static async buyCredits(user, data, latestPurchase) {
    // Start a transaction
    const client = await BaseTransactionDal.beginTransaction();
    try {
      logger.info('***** USER ID ****');
      logger.info(user);
      logger.info('***** Coins Data *****');
      logger.info(data);

      const {  bundle_id  } = data;
      const user_id = user;
      const {original_transaction_id, product_id, transaction_id, original_purchase_date_ms   } = latestPurchase;

      const { credits, price, id: package_id } = await PackagesDal.getPackageByProductId(product_id);
      const amountInCoins = price;

      // **Update ce_coins after successful payment**
      const userPayment = {
        user_id: user_id,
        subscription_id: 1,
        amount: amountInCoins,
        currency: CONSTANTS.CURRENCY, //discuss
        description: '', //discuss with marium
        date: dateFormat(Number(original_purchase_date_ms)),
        status: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.STATUS[1],
        ios_original_transaction_id: original_transaction_id,
        ios_transaction_id: transaction_id,
        ios_bundle_id: bundle_id,
        ios_web_order_line_item_id: '',
        package_id,
      };

      logger.info('Creating user payment record:', JSON.stringify(userPayment));
      await PaymentDal.create(userPayment, client); // Pass client for transaction

      await UserSubscriptionDal.incrementUserCredit(
        user_id,
        credits,
        package_id,
        client,
      ); // Pass client for transaction
      await UserDal.updateById(user_id, [
        { column: 'ios_transaction_id', value: original_transaction_id }
      ])
      logger.info(`User credit updated: +${credits} for User ID: ${user_id}`);
      const response = await PackagesDal.getUserCredits(user_id);
      await BaseTransactionDal.commitTransaction(client);
      //Change
      return {userCredits: response.ce_coins};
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

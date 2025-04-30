const { CONSTANTS } = require('../constant/constant');
const { UserDal, RoleDal } = require('../dal');
const { OfferCodeDal } = require('../dal/offerCode');
const { PackagesDal } = require('../dal/packages');
const { SubscriptionDal } = require('../dal/subscriptions');
const { UserOfferCodeDal } = require('../dal/userOfferCode');
const { PaymentDal } = require('../dal/userPaymentDal');
const { UserSubscriptionDal } = require('../dal/userSubscription');
const { getUserPermissions } = require('../utils/authorization');
const { logger } = require('../utils/logger');
const { OfferCodeService } = require('./offerCode');
const { PackagesService } = require('./packages');

class SubscriptionService {
  static async listSubscriptions(user_id) {
    const { subscriptions, userSubscription, premiumUser } =
      await SubscriptionDal.listSubscriptionsWithUser({ user_id });
    const freeSubscription = subscriptions.find(
      (subscription) => subscription.id === 1,
    );
    if (freeSubscription) {
      const { features, ...freeSubscriptionWithoutFeatures } = freeSubscription;
      userSubscription.push({
        ...freeSubscriptionWithoutFeatures,
        user_id: user_id.id,
        id: 0,
      });
    }

    const hasActiveSubscription = userSubscription.some(
      (userSub) => (userSub.stripe_subscription_status === CONSTANTS.PAID ||  (userSub.ios_original_transaction_id != null)),
    );

    const userCode = await UserOfferCodeDal.getWithOfferCodeByUserId(user_id.id);

  

    subscriptions.forEach((subscription) => {
      const userSub = userSubscription.find(
        (userSub) => userSub.subscription_id === subscription.id,
      );
      // if (subscription && subscription.plan_title && subscription.plan_title.toLowerCase() === 'year') {
      //   subscription.old_price = CONSTANTS.NEW_YEARLY_PRICE;
      // }
      // else {
      //   subscription.old_price = null;
      // }
      subscription.old_price = null;
   
      
      if (userSub) {
        subscription.auto_renew = userSub?.auto_renew || false;
        subscription.expired_date =userSub?.expired_date || null;
        if (
          userSub.stripe_subscription_status === CONSTANTS.PAID ||
          userSub.stripe_subscription_status === CONSTANTS.ACTIVE ||
          userSub.stripe_subscription_status === CONSTANTS.BILLING_GRACE_PERIOD ||
          (userSub.ios_original_transaction_id && subscription.sub_title.toLowerCase() !== 'free' &&  userSub.status === CONSTANTS.ACTIVE)
        ) {
          subscription.status = CONSTANTS.ACTIVE;
        } else if (userSub.stripe_subscription_status === CONSTANTS.PENDING 
          || userSub.ios_original_transaction_id && userSub.status === CONSTANTS.PENDING) {
          subscription.status = CONSTANTS.PENDING;
        } else {
          subscription.status = CONSTANTS.INACIVE;
        }
      } else {
        subscription.status = CONSTANTS.INACIVE;
       
       
      }

      if (subscription.sub_title.toLowerCase() === 'free') {
        if (!hasActiveSubscription) {
          subscription.status = CONSTANTS.ACTIVE;
        } else {
          subscription.status = CONSTANTS.INACIVE;
          
        }
        subscription.is_subscribed = false;
        subscription.auto_renew = true;
        subscription.expired_date = null;
      } else {
        subscription.is_subscribed = !!userSub;
      }

      
      
      if(userCode?.length > 0){
        userCode.forEach((code) => {
          if(code?.subscription_id === subscription.id){
            const price = parseFloat(subscription.price);
            const discountAmount = price * (CONSTANTS.DISCOUNT_PRICE / 100);
            const discountedPrice = price - discountAmount;
            subscription.old_price = price;
            subscription.price = discountedPrice.toFixed(2); // e.g., "17.99" â†’ "16.19"
          }
        });
      }
      
     
    });

    const userPermissions = await getUserPermissions(user_id.id);

    return { subscriptions, userSubscription, userPermissions, premiumUser };
  }

  static async #validateIosReceipt(receipt) {
    const receiptData = {
      'receipt-data': receipt, // The base64-encoded receipt from the client
      'password': process.env.APPLE_SHARED_SECRET, // Your shared secret from App Store Connect
      'exclude-old-transactions': true, // Exclude old transactions for auto-renewable subscriptions
    };

    try {
      const response = await fetch(process.env.APPLE_RECEIPT_VALIDATION_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(receiptData),
      });
      const data = await response.json();

      if (data.status !== 0) {
        throw new Error(`Apple receipt validation failed with status: ${data.status}`);
      }
      return data
    } catch (error) {
      throw error;
    }
  }

  static async validateReceipt(params) {
    const { platform, receipt, userId, productId } = params;
    logger.info("USER ID => " + userId + " PLATFORM "+ platform )

    if(platform === CONSTANTS.IOS) {
      // update platform
      await UserDal.updateById(userId, [
        { column: 'subscription_buying_platform', value: CONSTANTS.IOS }
      ])
      logger.info("USER ID => " + userId + " PLATFORM UPDATED ")

      const receiptValidated = await this.#validateIosReceipt(receipt);
      
      const crnaUser = await RoleDal.getByIndex('title', CONSTANTS.CRNA);
      const userRole = await UserDal.getByIndex('id', userId);

      logger.info(receiptValidated)

      if(receiptValidated?.latest_receipt_info?.length && crnaUser.id !== userRole.role_id){
        const latestTransaction = receiptValidated?.latest_receipt_info.find(item => item.product_id == productId);
        
        logger.info("USER ID " + userId + "ORIGINAL TRANSACTION ID " + latestTransaction?.original_transaction_id)

        const subscription = await SubscriptionDal.getByIndex('ios_subs_id', productId)
        logger.info("Product ID " + productId + "Subscription ID " + subscription?.idd)

        await UserDal.updateById(userId, [
          { column: 'ios_transaction_id', value: latestTransaction?.original_transaction_id },
          { column: CONSTANTS.IOS_WEBHOOK.COMMON.IS_PREMIUM, value: true },
          { column: CONSTANTS.IOS_WEBHOOK.COMMON.HEART, value: -1 },
          { column: CONSTANTS.IOS_WEBHOOK.COMMON.SUBSCRIPTION_ID, value: subscription?.id }
        ])

        await UserSubscriptionDal.updateUserSubsbyOriginalTransId(userId, latestTransaction?.original_transaction_id)
        await PaymentDal.updateUserSubsbyOriginalTransId(userId, latestTransaction?.original_transaction_id)  

        if(latestTransaction?.offer_code_ref_name) {
          const identifier = latestTransaction?.offer_code_ref_name
          const offerCode = await OfferCodeDal.getByIndex('ios_offer_identifier', identifier)
          logger.info(`Offer code result found for identifier: ${identifier} for user: ${userId}`)
          logger.info(offerCode)
          if(offerCode){
              const { id, code, } = offerCode;
              OfferCodeService.redeemOfferCode({ code, platform: CONSTANTS.IN_APP_PURCHASE_PLATFORMS.IOS, userId, offerCodeId: id })
              logger.info(`Offer redeemed for code: ${code} and user: ${userId} against identifier: ${identifier}`)
          }
        }
      }
      if(crnaUser.id === userRole.role_id){
        const latestTransaction = receiptValidated?.receipt;
        const latestInfo = receiptValidated.receipt.in_app;
        const filteredPurchases = latestInfo.filter(purchase => purchase.product_id === productId);
        await PackagesService.buyCredits(userId, latestTransaction, filteredPurchases[0]);
        const response = await PackagesDal.getUserCredits(userId);
        return response;
      }
   
      return receiptValidated;
    }
    if(platform === CONSTANTS.ANDROID) {}// do android based validation rule/check
  }
}
module.exports = { SubscriptionService };
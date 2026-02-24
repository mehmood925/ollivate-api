const { default: Stripe } = require('stripe');
const errorMessages = require('../constant/error-messages');
const { OfferCodeDal } = require('../dal/offerCode');
const { UserOfferCodeDal } = require('../dal/userOfferCode');
const { UserSubscriptionDal } = require('../dal/userSubscription');
const CustomError = require('../utils/error');
const { logger } = require('../utils/logger');
const { SubscriptionDal } = require('../dal/subscriptions');
const { CONSTANTS } = require('../constant/constant');
const stripe = require('stripe')(process.env.STRIPE_TEST_KEY);

class OfferCodeService {

  static async redeemOfferCode(params){
    const offerCodeReachedLimit = await OfferCodeDal.offerCodeReachedLimit(params);
    if (offerCodeReachedLimit)
      logger.info(`Offer code: ${params.code}`, errorMessages.OFFER_CODE_REACHED_LIMIT);

    const offerCodeAlreadyUsed = await UserOfferCodeDal.getByFilter({
      user_id: params.userId,
      offer_code_id: params.offerCodeId,
    });
    if (offerCodeAlreadyUsed) {
      logger.info(`Offer code: ${params.code}`, errorMessages.OFFER_CODE_ALREADY_AVAILED);
    } else {
      UserOfferCodeDal.create({
        user_id: params.userId,
        offer_code_id: params.offerCodeId,
      });
      OfferCodeDal.incrementRedemptionCount(params);
    }
    return true;
  }

  static async validateOfferCode(params) {
    const validOfferCode = await OfferCodeDal.validateOfferCode(params);
    if (!validOfferCode)
      throw new CustomError(errorMessages.OFFER_CODE_INVALID);

    return validOfferCode;
  }

  static async validateStripeOfferCode(params) {
    const { userId, code, subscription  } = params;
    const promoCodes = await stripe.promotionCodes.list({
      code: code,
      active: true,
      limit: 1,
    });
    const validPromo = promoCodes.data[0];
    if (!validPromo) {
      throw new Error('Invalid or expired promo code');
    }
    const existingPromo = await UserSubscriptionDal.getPromoCodeByCode(code, subscription);

    if (!existingPromo) {
      throw new Error(
        'Promo code is valid on Stripe but not recognized in our system',
      );
    }
    const validOfferCode = await OfferCodeDal.validateOfferCode(params);
    if (!validOfferCode)
      throw new CustomError(errorMessages.OFFER_CODE_INVALID);
    const offerCodeReachedLimit =
      await OfferCodeDal.offerCodeReachedLimit(params);
    if (offerCodeReachedLimit)
      throw new CustomError(errorMessages.OFFER_CODE_REACHED_LIMIT);

    const offerCodeAlreadyUsed = await UserOfferCodeDal.getByFilter({
      user_id: userId,
      offer_code_id: existingPromo.id,
    });
    if (offerCodeAlreadyUsed)
      throw new CustomError(errorMessages.OFFER_CODE_ALREADY_AVAILED);

    UserOfferCodeDal.create({
      user_id: userId,
      offer_code_id: existingPromo.id,
      // subscription_id: existingPromo.subscription_id,
    });
    OfferCodeDal.incrementRedemptionCount(params);
     if(existingPromo.subscription_id){
      const subscriptionData = await SubscriptionDal.getSubscriptionById(existingPromo.subscription_id);
      const price = parseFloat(subscriptionData.price);
      const discountAmount = price * (parseInt(existingPromo.discount) / 100);
      const discountedPrice = price - discountAmount;
      existingPromo.old_price = price;
      existingPromo.price = discountedPrice.toFixed(2); // e.g., "17.99" â†’ "16.19"
     }
    
    return existingPromo;
  }
}
module.exports = { OfferCodeService };

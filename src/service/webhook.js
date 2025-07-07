const jwt = require('jsonwebtoken');
const { UserDal } = require('../dal/user');
const { SubscriptionService } = require('../service/subscriptions');
const { CONSTANTS } = require('../constant/constant');
const { UserSubscriptionDal } = require('../dal/userSubscription');
const { PaymentDal } = require('../dal/userPaymentDal');
const { logger } = require('../utils/logger');
const { BaseTransactionDal } = require('../dal/baseTransaction');
const { UserSubscriptionHistoryDal } = require('../dal/userSubscriptionHistory');
const errorMessages = require('../constant/error-messages');
const { dateFormat, dateFormatNow } = require('../utils/common');
const { SubscriptionDal } = require('../dal/subscriptions');
const { OfferCodeService } = require('../service/offerCode')
const { OfferCodeDal } = require('../dal/offerCode');
const { checkAndExpireTrial } = require('../utils/handleFreeTrial');

class WebhookService{
    static async #redeemOfferCode(params){
        try{
            const { identifier, userId } = params
            const offerCode = await OfferCodeDal.getByIndex('ios_offer_identifier', identifier)
            logger.info(`Offer code result found for identifier: ${identifier} for user: ${userId}`)
            logger.info(offerCode)
            if(offerCode){
                const { id, code, } = offerCode;
                OfferCodeService.redeemOfferCode({ code, platform: CONSTANTS.IN_APP_PURCHASE_PLATFORMS.IOS, userId, offerCodeId: id })
                logger.info(`Offer redeemed for code: ${code} and user: ${userId} against identifier: ${identifier}`)
            }
            return true;
        }catch(err){
            logger.info("Got error in offer code flow")
            logger.info(err);
            return false;
        }
    }

    static #calculateTrialEndDate(startDate, offerPeriod) {
        logger.info(`[iOS Webhook] Calculating trial end date - startDate: ${startDate}, offerPeriod: ${offerPeriod}`);
        const regex = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?$/;
        const match = offerPeriod.match(regex);
        logger.info(`[iOS Webhook] Match result: ${JSON.stringify(match)}`);
        if (!match) return null;
        logger.info(`[iOS Webhook] Match result: ${JSON.stringify(match)}`);
        const years = parseInt(match[1] || "0", 10);
        const months = parseInt(match[2] || "0", 10);
        const weeks = parseInt(match[3] || "0", 10);
        const days = parseInt(match[4] || "0", 10);
    
        // Use native Date
        let trialEnd = new Date(startDate);
        if (isNaN(trialEnd.getTime())) return null;
    
        // Add years
        if (years) trialEnd.setUTCFullYear(trialEnd.getUTCFullYear() + years);
        // Add months
        if (months) trialEnd.setUTCMonth(trialEnd.getUTCMonth() + months);
        // Add weeks
        if (weeks) trialEnd.setUTCDate(trialEnd.getUTCDate() + weeks * 7);
        // Add days
        if (days) trialEnd.setUTCDate(trialEnd.getUTCDate() + days);
    
        return trialEnd.getTime();
      }

    static async handleAppleIAPNotifications(payload){
        try{
            
            const signedTransInfo = payload.data?.signedTransactionInfo
            
            if(payload.data?.signedTransactionInfo) {
               payload.data.signedTransactionInfo = jwt.decode(payload.data?.signedTransactionInfo);
            }
            if(payload.data?.signedRenewalInfo) {
                payload.data.signedRenewalInfo = jwt.decode(payload.data?.signedRenewalInfo);
            }
            logger.info(`Received Notification payload: ${JSON.stringify(payload)}`);

            const notificationType = payload?.notificationType;
            const subtype = payload?.subtype;
            
            switch (notificationType) {
                case CONSTANTS?.IOS_WEBHOOK.EVENT.CONSUMPTION_REQUEST:
                    logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.UNKNOWN_SUBTYPE(notificationType, subtype));
                    break;
                case CONSTANTS?.IOS_WEBHOOK.EVENT.SUBSCRIBED:
                    switch (subtype) {
                        case CONSTANTS?.IOS_WEBHOOK.EVENT.SUBTYPE.INITIAL_BUY:
                            await this.handleSubscribedEvent(payload?.data, subtype, notificationType, signedTransInfo)
                            break
                        case CONSTANTS?.IOS_WEBHOOK.EVENT.SUBTYPE.RESUBSCRIBE:
                            await this.handleSubscribedEvent(payload?.data, subtype, notificationType, signedTransInfo)
                            break
                        default:
                            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.UNKNOWN_SUBTYPE(notificationType, subtype));
                            break
                    }
                    break;
                case CONSTANTS?.IOS_WEBHOOK.EVENT.DID_CHANGE_RENEWAL_PREF:
                    switch(subtype){
                        case CONSTANTS?.IOS_WEBHOOK.EVENT.SUBTYPE.DOWNGRADE:
                            await this.handleDowngrade(payload.data, subtype, notificationType)
                            break;
                        case CONSTANTS?.IOS_WEBHOOK.EVENT.SUBTYPE.UPGRADE:
                            await this.handleUpgrade(payload?.data, subtype, notificationType)
                            break;
                        default:
                            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.UNKNOWN_SUBTYPE(notificationType, subtype));
                                await this.handleCancelPreference(payload?.data, subtype, notificationType) // effectively cancelling downgrade
                            break
                    }
                    break;
                case CONSTANTS?.IOS_WEBHOOK.EVENT.DID_CHANGE_RENEWAL_STATUS:
                    switch(subtype){
                        case CONSTANTS?.IOS_WEBHOOK.EVENT.SUBTYPE.AUTO_RENEW_DISABLED:
                            this.handleDidChangeRenewalStatusEvent(payload?.data, false, subtype, notificationType)
                            break;
                        case CONSTANTS?.IOS_WEBHOOK.EVENT.SUBTYPE.AUTO_RENEW_ENABLED:
                            this.handleDidChangeRenewalStatusEvent(payload?.data, true, subtype, notificationType)
                            break;
                        default:
                            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.UNKNOWN_SUBTYPE(notificationType, subtype)); 
                            break
                    }
                    break;
    
                case CONSTANTS?.IOS_WEBHOOK.EVENT.DID_RENEW:
                    switch (subtype) {
                        case CONSTANTS?.IOS_WEBHOOK.EVENT.SUBTYPE.BILLING_RECOVERY:
                           await this.handleBillingRecoveryInDidRenew(payload?.data, subtype, notificationType)
                            break;
                    default:
                        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.UNKNOWN_SUBTYPE(notificationType, subtype)); 
                        await this.handleSubsRenew(payload?.data, subtype, notificationType)
                        break
                    }
                    break;
                                
                case CONSTANTS.IOS_WEBHOOK.EVENT.DID_FAIL_TO_RENEW:
                    switch (subtype) {
                        case CONSTANTS.IOS_WEBHOOK.EVENT.SUBTYPE.GRACE_PERIOD:
                            await this.handleGracePeriod(payload?.data, subtype, notificationType)
                            break;
                        case CONSTANTS.IOS_WEBHOOK.EVENT.SUBTYPE.EMPTY:
                            await this.handleFailToRenewWithEmptySubType(payload?.data, subtype, notificationType)
                            break;
                        default:
                            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.UNKNOWN_SUBTYPE(notificationType, subtype)); 
                            break;
                    }
                    break;
            
                case CONSTANTS.IOS_WEBHOOK.EVENT.GRACE_PERIOD_EXPIRED:
                    await this.handleGracePeriodExpiredEvent(payload.data, subtype, notificationType)
                    break;
                    
                case CONSTANTS.IOS_WEBHOOK.EVENT.EXPIRED:
                    await this.handleExpiredEvent(payload.data, subtype, notificationType)
                    break;
            
                case CONSTANTS.IOS_WEBHOOK.EVENT.REFUND:
                    logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.UNKNOWN_SUBTYPE(notificationType, subtype)); 
                    break;

                case CONSTANTS.IOS_WEBHOOK.EVENT.OFFER_REDEEMED:
                    switch (subtype) {
                        case CONSTANTS?.IOS_WEBHOOK.EVENT.SUBTYPE.DOWNGRADE:
                            await this.handleDowngrade(payload.data, subtype, notificationType)
                            break;
                        case CONSTANTS?.IOS_WEBHOOK.EVENT.SUBTYPE.UPGRADE:
                            await this.handleUpgrade(payload?.data, subtype, notificationType)
                            break;
                        default:
                            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.UNKNOWN_SUBTYPE(notificationType, subtype)); 
                            break;
                    }
                    break;
            }

        }catch(err){
            logger.info(`Error in handleAppleIAPNotifications: ${err.message}`)
        }
    }

    static async handleSubscribedEvent(transData, subtype, eventType, signedTransInfo) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(CONSTANTS.IOS_WEBHOOK.EVENT.SUBSCRIBED, subtype));
        const client = await BaseTransactionDal.beginTransaction();
        let userId;
        let userSubsObj;
        try {

            // Ensure client is active before proceeding
            if (!client) throw new Error("Database client is not available.");

            // 2. **Get Subscription Data**
            const subscription = await SubscriptionDal.getByIndex(
                CONSTANTS.IOS_WEBHOOK.COMMON.IOS_SUBSC_ID, 
                transData?.signedTransactionInfo?.productId, 
                client
            );
            if (!subscription) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.SUBSCRIPTION_NOT_FOUND);
            
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBS_SELECTED(subscription));
            
            if(transData?.signedRenewalInfo.appAccountToken) {
                // 1. **Get User Data**
                const userData = await UserDal.getByIndex(
                   "uuid",
                    transData?.signedRenewalInfo.appAccountToken,
                    client
                );
                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));
                userId = userData?.id;
                userSubsObj = {
                    user_id: userId,
                    subscription_id: subscription?.id,
                    subscription_date: dateFormat(transData?.signedTransactionInfo?.purchaseDate),
                    auto_renewal_date: dateFormat(transData?.signedRenewalInfo?.renewalDate),
                    auto_renew: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.IOS_AUTO_RENEW_STATUS[transData?.signedRenewalInfo.autoRenewStatus],
                    status: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.STATUS[transData?.status],
                    ios_original_transaction_id: transData?.signedTransactionInfo?.originalTransactionId,
                    ios_transaction_id: transData?.signedTransactionInfo?.transactionId,
                    ios_bundle_id: transData?.signedTransactionInfo?.bundleId,
                    expired_date: dateFormat(transData?.signedTransactionInfo?.expiresDate),
                    ios_web_order_line_item_id: transData?.signedTransactionInfo?.webOrderLineItemId
                };
                /* Redeeming Offer(if user redeemed it) and keeping record for that user in DB */
                if(transData?.signedRenewalInfo?.offerIdentifier) this.#redeemOfferCode({ identifier: transData?.signedRenewalInfo?.offerIdentifier, userId });

                // Handle user free trial 
                await checkAndExpireTrial(userData)

            } else {
                userSubsObj = {
                   
                    subscription_id: subscription?.id,
                    subscription_date: dateFormat(transData?.signedTransactionInfo?.purchaseDate),
                    auto_renewal_date: dateFormat(transData?.signedRenewalInfo?.renewalDate),
                    auto_renew: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.IOS_AUTO_RENEW_STATUS[transData?.signedRenewalInfo.autoRenewStatus],
                    status: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.STATUS[transData?.status],
                    ios_original_transaction_id: transData?.signedTransactionInfo?.originalTransactionId,
                    ios_transaction_id: transData?.signedTransactionInfo?.transactionId,
                    ios_bundle_id: transData?.signedTransactionInfo?.bundleId,
                    expired_date: dateFormat(transData?.signedTransactionInfo?.expiresDate),
                    ios_web_order_line_item_id: transData?.signedTransactionInfo?.webOrderLineItemId
                };
            }
                        
             // 4. **Store Subscription in Database**
            const userSubsRes = await UserSubscriptionDal.create(userSubsObj, client);
            if (!userSubsRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_USER_SUBSC);
            
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBSC_CREATED(userId, userSubsRes));
    
             // 5. **Prepare Payment Object**
            const amount = parseFloat((transData?.signedTransactionInfo?.price / 1000).toFixed(3));
            let userPayment
            if(userId) {
                userPayment = {
                    user_id: userId,
                    subscription_id: subscription?.id,
                    amount: amount,
                    currency: transData?.signedTransactionInfo?.currency,
                    description: CONSTANTS.IOS_WEBHOOK.COMMON.IOS_EVENT_DESC(eventType, subtype, amount, transData?.signedTransactionInfo?.currency),
                    date: dateFormat(transData?.signedTransactionInfo?.purchaseDate),
                    status: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.STATUS[transData?.status],
                    ios_original_transaction_id: transData?.signedTransactionInfo?.originalTransactionId,
                    ios_transaction_id: transData?.signedTransactionInfo?.transactionId,
                    ios_bundle_id: transData?.signedTransactionInfo?.bundleId,
                    ios_web_order_line_item_id: transData?.signedTransactionInfo?.webOrderLineItemId
                };
            } else {
                userPayment = {
                    subscription_id: subscription?.id,
                    amount: amount,
                    currency: transData?.signedTransactionInfo?.currency,
                    description: CONSTANTS.IOS_WEBHOOK.COMMON.IOS_EVENT_DESC(eventType, subtype, amount, transData?.signedTransactionInfo?.currency),
                    date: dateFormat(transData?.signedTransactionInfo?.purchaseDate),
                    status: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.STATUS[transData?.status],
                    ios_original_transaction_id: transData?.signedTransactionInfo?.originalTransactionId,
                    ios_transaction_id: transData?.signedTransactionInfo?.transactionId,
                    ios_bundle_id: transData?.signedTransactionInfo?.bundleId,
                    ios_web_order_line_item_id: transData?.signedTransactionInfo?.webOrderLineItemId
                };
            }
            
             // 6. **Store Payment in Database**
            const userPaymentRes = await PaymentDal.create(userPayment, client);
            if (!userPaymentRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_USER_PAYMENT);
            
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.PAYMENT_CREATED(userId, userPaymentRes));
    
            if(userId) {
                logger.info(`[iOS Webhook] Entered userId block for user: ${userId}`);
                // 7. **Update User Subscription Status**
                const updateFields = [
                    { column: CONSTANTS.IOS_WEBHOOK.COMMON.IS_PREMIUM, value: true },
                    { column: CONSTANTS.IOS_WEBHOOK.COMMON.HEART, value: -1 },
                    { column: CONSTANTS.IOS_WEBHOOK.COMMON.SUBSCRIPTION_ID, value: subscription?.id }
                ];
               
                logger.info(`[iOS Webhook] Initial updateFields: ${JSON.stringify(updateFields)}`);
                logger.info(`[iOS Webhook] Free trial calculation starting - offerDiscountType: ${transData?.signedTransactionInfo?.offerDiscountType}, Type: ${CONSTANTS.IOS_WEBHOOK.IOS_OFFER_DISCOUNT_TYPE.FREE_TRIAL}`);

                if(transData?.signedTransactionInfo?.offerDiscountType === CONSTANTS.IOS_WEBHOOK.IOS_OFFER_DISCOUNT_TYPE.FREE_TRIAL) {
                    logger.info(`[iOS Webhook] Entered FREE_TRIAL for user: ${userId}`);
                    const trialEndDate = this.#calculateTrialEndDate(transData?.signedTransactionInfo?.purchaseDate, transData?.signedTransactionInfo?.offerPeriod);
                    logger.info(`[iOS Webhook] Calculated trialEndDate: ${trialEndDate}`);
                    if (trialEndDate) {
                        logger.info(`[iOS Webhook] Free trial calculation - purchaseDate: ${transData?.signedTransactionInfo?.purchaseDate}, offerPeriod: ${transData?.signedTransactionInfo?.offerPeriod}, trialEndDate: ${trialEndDate}`);
                        updateFields.push(
                            { column: CONSTANTS.IOS_WEBHOOK.COMMON.FREE_TRIAL_AVAILED, value: true },
                            { column: CONSTANTS.IOS_WEBHOOK.COMMON.TRIAL_START_DATE, value: dateFormat(transData?.signedTransactionInfo?.purchaseDate) },
                            { column: CONSTANTS.IOS_WEBHOOK.COMMON.TRIAL_END_DATE, value: dateFormat(trialEndDate) },
                            { column: CONSTANTS.IOS_WEBHOOK.COMMON.FREE_TRIAL_STATUS, value: CONSTANTS.ACTIVE }
                        );
                        logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.UPDATE_USER_TRIAL_STATUS(userId, CONSTANTS.ACTIVE));
                    } else {
                        logger.info(`[iOS Webhook] Free trial calculation failed - purchaseDate: ${transData?.signedTransactionInfo?.purchaseDate}, offerPeriod: ${transData?.signedTransactionInfo?.offerPeriod}`);
                    }
                    
                }
                logger.info(`[iOS Webhook] Free trial calculation ending - offerDiscountType: ${transData?.signedTransactionInfo?.offerDiscountType}, Type: ${CONSTANTS.IOS_WEBHOOK.IOS_OFFER_DISCOUNT_TYPE.FREE_TRIAL}`);
                logger.info(`[iOS Webhook] Final updateFields before DB update: ${JSON.stringify(updateFields)}`);

                const user = await UserDal.updateById(userId, updateFields, client);
        
                if (!user) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_UPDATE_USER);
                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_UPDATED(userId));
            }

            // 8. **Commit Transaction**
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));
    
        } catch (error) {
             // Rollback in case of any failure
            console.log('inside catch before release client ')
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(
                eventType, subtype, transData?.signedTransactionInfo?.originalTransactionId, error?.message
            ));
        } finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }
    }

    static async handleOfferRedeemedEvent(transData, subtype, eventType) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(CONSTANTS.IOS_WEBHOOK.EVENT.SUBSCRIBED, subtype));
        const client = await BaseTransactionDal.beginTransaction();
        let userId;
        try {

            // Ensure client is active before proceeding
            if (!client) throw new Error("Database client is not available.");

            // 1. **Get User Data**
            const userData = await UserDal.getByIndex(
                "uuid",
                transData?.signedRenewalInfo.appAccountToken,
                client
            );
            if (!userData) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_NOT_FOUND_BY_IOS_TRANS_ID);
            
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));
            userId = userData?.id;
            
            /* Redeeming Offer(if user redeemed it) and keeping record for that user in DB */
            if(transData?.signedRenewalInfo?.offerIdentifier) this.#redeemOfferCode({ identifier: transData?.signedRenewalInfo?.offerIdentifier, userId });

            // 2. **Commit Transaction**
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));
    
        } catch (error) {
             // Rollback in case of any failure
            console.log('inside catch before release client ')
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(
                eventType, subtype, transData?.signedTransactionInfo?.originalTransactionId, error?.message
            ));
        } finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }
    }
    

    static async handleBillingRecoveryInDidRenew(transData, subtype, eventType) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(eventType, subtype))
        const client = await BaseTransactionDal.beginTransaction();
        let userId; 
    
        try {
            // 1. **Get User Data**
            // const userData = await UserDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, transData?.signedTransactionInfo?.originalTransactionId, client);
            const userData = await UserDal.getByIndex(
                CONSTANTS.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, 
                transData?.signedTransactionInfo?.originalTransactionId, 
                client
            );
            if (!userData) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_NOT_FOUND_BY_IOS_TRANS_ID);
            
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));

            userId = userData?.id;

            // 2. **Get Subscription Data**
            const subscription = await SubscriptionDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_SUBSC_ID, transData?.signedTransactionInfo?.productId, client);
            if(!subscription) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.SUBSCRIPTION_NOT_FOUND);
            
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBS_SELECTED(subscription));

             // 3. **Prepare Subscription Object**
            const userSubsObj = {
                user_id: userId,
                subscription_id: subscription?.id,
                subscription_date: dateFormat(transData?.signedTransactionInfo?.purchaseDate),
                auto_renewal_date: dateFormat(transData?.signedRenewalInfo?.renewalDate),
                auto_renew: CONSTANTS?.IOS_WEBHOOK.IOS_STATUS.IOS_AUTO_RENEW_STATUS[transData?.signedRenewalInfo.autoRenewStatus],
                status: 'active',
                ios_original_transaction_id: transData?.signedTransactionInfo?.originalTransactionId,
                ios_transaction_id: transData?.signedTransactionInfo?.transactionId,
                ios_bundle_id: transData?.signedTransactionInfo?.bundleId,
                expired_date: dateFormat(transData?.signedTransactionInfo?.expiresDate),
                ios_web_order_line_item_id: transData?.signedTransactionInfo?.webOrderLineItemId
            };
    
             // 4. **Store Subscription in Database**
            const userSubsRes = await UserSubscriptionDal.create(userSubsObj, client);
            if (!userSubsRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_USER_SUBSC);
            
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBSC_CREATED(userId, userSubsRes));

            // 5. **Prepare Payment Object**
            const amount = parseFloat((transData?.signedTransactionInfo?.price/1000).toFixed(3))
            const userPayment = {
                user_id: userId,
                subscription_id: subscription?.id,
                amount: amount,
                currency: transData?.signedTransactionInfo?.currency,
                description: CONSTANTS.IOS_WEBHOOK.COMMON.IOS_EVENT_DESC(eventType, subtype, amount, transData?.signedTransactionInfo?.currency),
                date: dateFormat(transData?.signedTransactionInfo?.purchaseDate),
                status: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.STATUS[transData?.status],
                ios_original_transaction_id: transData?.signedTransactionInfo?.originalTransactionId,
                ios_transaction_id: transData?.signedTransactionInfo?.transactionId,
                ios_bundle_id: transData?.signedTransactionInfo?.bundleId,
                ios_web_order_line_item_id: transData?.signedTransactionInfo?.webOrderLineItemId
            };
    
            // 6. **Prepare Payment in Database**
            const userPaymentRes = await PaymentDal.create(userPayment, client);
            if (!userPaymentRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_USER_PAYMENT);
            
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.PAYMENT_CREATED(userId, userPaymentRes));
    
            // 7. **Update user in database**
            const user = await UserDal.updateById(userId, [
                { column: CONSTANTS.IOS_WEBHOOK.COMMON.IS_PREMIUM, value: true },
                { column: CONSTANTS.IOS_WEBHOOK.COMMON.HEART, value: -1 },
                { column: CONSTANTS.IOS_WEBHOOK.COMMON.SUBSCRIPTION_ID, value: subscription?.id }
            ], client);

            if (!user ) throw new Error(errorMessages?.IOS_WEBHOOK_ERRORS.FAILED_TO_UPDATE_USER);
            logger.info(CONSTANTS?.IOS_WEBHOOK.MESSAGE.USER_UPDATED(userId));
    
            //  **Commit Transaction**
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));

        } catch (error) {
            console.log('inside catch before release client ')
            //  **Rollback in case of failure**
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(eventType, subtype, 
                transData?.signedTransactionInfo?.originalTransactionId, error?.message));
            throw error;
        } finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }
    }

    static async handleUpgrade(transData, subtype, eventType) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(CONSTANTS.IOS_WEBHOOK.EVENT.DID_CHANGE_RENEWAL_PREF, 
            CONSTANTS.IOS_WEBHOOK.EVENT.SUBTYPE.UPGRADE))
        const client = await BaseTransactionDal.beginTransaction();
        let userId

        try {
            // 1. ** Get user **
            // const userData = await UserDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, transData?.signedTransactionInfo?.originalTransactionId, client);
            const userData = await UserDal.getByIndex(
                CONSTANTS.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, 
                transData?.signedTransactionInfo?.originalTransactionId, 
                client
            );
            if (!userData) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_NOT_FOUND_BY_IOS_TRANS_ID);
            
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));

            userId = userData?.id;

            /* Redeeming Offer(if user redeemed it) and keeping record for that user in DB */
            if(transData?.signedRenewalInfo?.offerIdentifier) this.#redeemOfferCode({ identifier: transData?.signedRenewalInfo?.offerIdentifier, userId });

            // Handle user free trial 
            await checkAndExpireTrial(userData)

            // 2. ** Get user subscriptions **
            const userSubs = await UserSubscriptionDal.getAllByIndex(
                [
                    {user_id: userId}
                ], client
            )
            if(!userSubs || userSubs.length === 0) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_SUBS_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBS_SELECTED(userSubs));

            // 3. ** Create user subscription history object **
            const userSubsHistoryObj = {
                user_id: userSubs[0].user_id,
                subscription_id: userSubs[0].subscription_id,
                subscription_date: userSubs[0].subscription_date,
                auto_renewal_date: userSubs[0].auto_renewal_date,
                status: userSubs[0].status,
                ios_original_transaction_id: userSubs[0].ios_original_transaction_id,
                ios_transaction_id: userSubs[0].ios_transaction_id,
                ios_bundle_id: userSubs[0].ios_bundle_id,
                ios_web_order_line_item_id: userSubs[0].ios_web_order_line_item_id,
                auto_renew: userSubs[0].auto_renew,
                expired_date: userSubs[0].expired_date,
                move_at: dateFormatNow() 
            };

            // 4. **  Create user subscription history object **
            const historyRes = await UserSubscriptionHistoryDal.create(userSubsHistoryObj, client);
            if (!historyRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_SUBS_HISTORY);
    
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_HISTORY_CREATED(userId, historyRes));

            // 5. **  Delete old user subscription  **
            const deleteRes = await UserSubscriptionDal.deleteById(userSubs[0].id, client);
            if (!deleteRes) throw new Error(errorMessages?.IOS_WEBHOOK_ERRORS.FAILED_TO_DELETE_SUBSCRIPTION);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_DELETED(deleteRes));
            

            // 6. **  Fetch new subscription **
            const newSub = await SubscriptionDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_SUBSC_ID, 
                transData?.signedRenewalInfo?.autoRenewProductId, client);
            if (!newSub) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.SUBSCRIPTION_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBS_SELECTED(newSub));

           // 7. **  Create new user subscription **
            const newUserSubsObj = {
                user_id: userId,
                subscription_id: newSub?.id,
                subscription_date: dateFormat(transData?.signedTransactionInfo?.purchaseDate),
                auto_renewal_date: dateFormat(transData?.signedRenewalInfo?.renewalDate),
                status: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.STATUS[transData?.status],
                ios_original_transaction_id: transData?.signedTransactionInfo?.originalTransactionId,
                ios_transaction_id: transData?.signedTransactionInfo?.transactionId,
                ios_bundle_id: transData?.signedTransactionInfo?.bundleId,
                expired_date: dateFormat(transData?.signedTransactionInfo?.expiresDate),
                ios_web_order_line_item_id: transData?.signedTransactionInfo?.webOrderLineItemId
            };
            const newUserSubsRes = await UserSubscriptionDal.create(newUserSubsObj, client);
            if (!newUserSubsRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_USER_SUBSC);
    
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBSC_CREATED(userId, newUserSubsRes))

            // 8. ** Create user payment **
            const amount = parseFloat((transData?.signedTransactionInfo?.price/1000).toFixed(3))
            const userPayment = {
                user_id: userId,
                subscription_id: newSub?.id,
                amount: amount,
                currency: transData?.signedTransactionInfo?.currency,
                description: CONSTANTS.IOS_WEBHOOK.COMMON.IOS_EVENT_DESC(eventType, subtype, amount, transData?.signedTransactionInfo?.currency),
                date: dateFormat(transData?.signedTransactionInfo?.purchaseDate),
                status: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.STATUS[transData?.status],
                ios_original_transaction_id: transData?.signedTransactionInfo?.originalTransactionId,
                ios_transaction_id: transData?.signedTransactionInfo?.transactionId,
                ios_bundle_id: transData?.signedTransactionInfo?.bundleId,
                ios_web_order_line_item_id: transData?.signedTransactionInfo?.webOrderLineItemId
            };
            const userPaymentRes = await PaymentDal.create(userPayment, client);
            if (!userPaymentRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_USER_PAYMENT);
            
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.PAYMENT_CREATED(userId, userPaymentRes));

            // 9. **  Update user **
            const userUpdateRes = await UserDal.updateById(userId, [
                { column: CONSTANTS.IOS_WEBHOOK.COMMON.SUBSCRIPTION_ID, value: newSub?.id }
            ], client);
            if (!userUpdateRes ) throw new Error(errorMessages?.IOS_WEBHOOK_ERRORS.FAILED_TO_UPDATE_USER);
            logger.info(CONSTANTS?.IOS_WEBHOOK.MESSAGE.USER_UPDATED(userId));
    
            // ** Commit Transaction **
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));
    
        } catch (error) {
            console.log('inside catch before release client ')
            //  **  Rollback transaction in case of failure **
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(eventType, subtype, 
            transData?.signedTransactionInfo?.originalTransactionId, error?.message));
            throw error;
        } finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }
    }

    static async handleDowngrade(transData, subtype, eventType) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(CONSTANTS.IOS_WEBHOOK.EVENT.DID_CHANGE_RENEWAL_PREF, 
            CONSTANTS.IOS_WEBHOOK.EVENT.SUBTYPE.DOWNGRADE))
        const client = await BaseTransactionDal.beginTransaction();
        let userId; 

        try {
            // 1. **  Get user buy original transaction id **
            // const userData = await UserDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, transData?.signedTransactionInfo?.originalTransactionId, client);
            const userData = await UserDal.getByIndex(
                CONSTANTS.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, 
                transData?.signedTransactionInfo?.originalTransactionId, 
                client
            );
            if (!userData) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_NOT_FOUND_BY_IOS_TRANS_ID);
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));
            userId = userData?.id;


            // 2. **  Get Subscription **
            const newSub = await SubscriptionDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_SUBSC_ID, 
                transData?.signedRenewalInfo?.autoRenewProductId, client);
            if (!newSub) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.SUBSCRIPTION_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBS_SELECTED(newSub));

            const downgradeOnTrial = transData?.signedTransactionInfo?.offerDiscountType === CONSTANTS.IOS_WEBHOOK.IOS_OFFER_DISCOUNT_TYPE.FREE_TRIAL;
            if (downgradeOnTrial) {            
        
                // 3. ** Get user subscription **
                const userSubs = await UserSubscriptionDal.getAllByIndex(
                    [
                        {user_id: userId}
                    ], client
                )
                if(!userSubs || userSubs.length === 0) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_SUBS_NOT_FOUND);
                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBS_SELECTED(userSubs));

                // 4. ** Create user subscription history object **
                const userSubsHistoryObj = {
                    user_id: userSubs[0].user_id,
                    subscription_id: userSubs[0].subscription_id,
                    subscription_date: userSubs[0].subscription_date,
                    auto_renewal_date: userSubs[0].auto_renewal_date,
                    status: userSubs[0].status,
                    ios_original_transaction_id: userSubs[0].ios_original_transaction_id,
                    ios_transaction_id: userSubs[0].ios_transaction_id,
                    ios_bundle_id: userSubs[0].ios_bundle_id,
                    ios_web_order_line_item_id: userSubs[0].ios_web_order_line_item_id,
                    auto_renew: userSubs[0].auto_renew,
                    expired_date: userSubs[0].expired_date,
                    move_at: dateFormatNow(),
                    reason: `User downgraded the subscription during the '${transData.notificationType}' event (subtype: '${transData.subtype}').`
                };

                const historyRes = await UserSubscriptionHistoryDal.create(userSubsHistoryObj, client);
                if (!historyRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_SUBS_HISTORY);

                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_HISTORY_CREATED(userId, historyRes));

                // 5. ** Create user payment **
                const amount = parseFloat((transData?.signedTransactionInfo?.price/1000).toFixed(3))
                const userPayment = {
                    user_id: userId,
                    subscription_id: newSub?.id,
                    amount,
                    currency: transData?.signedTransactionInfo?.currency,
                    description: CONSTANTS.IOS_WEBHOOK.COMMON.IOS_EVENT_DESC(transData.notificationType, transData.subtype, amount, transData?.signedTransactionInfo?.currency),
                    date: dateFormat(transData?.signedTransactionInfo?.purchaseDate),
                    status: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.STATUS[transData?.status],
                    ios_original_transaction_id: transData?.signedTransactionInfo?.originalTransactionId,
                    ios_transaction_id: transData?.signedTransactionInfo?.transactionId,
                    ios_bundle_id: transData?.signedTransactionInfo?.bundleId,
                    ios_web_order_line_item_id: transData?.signedTransactionInfo?.webOrderLineItemId
                };
                const userPaymentRes = await PaymentDal.create(userPayment, client);
                if (!userPaymentRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_USER_PAYMENT);
        
                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.PAYMENT_CREATED(userId, userPaymentRes));
            
            }

            // 6. **  Create uuser subscription object **
            const newUserSubsObj = {
                user_id: userId,
                subscription_id: newSub?.id,
                subscription_date: dateFormat(transData?.signedTransactionInfo?.purchaseDate),
                auto_renewal_date: dateFormat(transData?.signedRenewalInfo?.renewalDate),
                status: downgradeOnTrial ? CONSTANTS.ACTIVE : CONSTANTS.PENDING,
                ios_original_transaction_id: transData?.signedTransactionInfo?.originalTransactionId,
                ios_transaction_id: transData?.signedTransactionInfo?.transactionId,
                ios_bundle_id: transData?.signedTransactionInfo?.bundleId,
                expired_date: dateFormat(transData?.signedTransactionInfo?.expiresDate),
                ios_web_order_line_item_id: transData?.signedTransactionInfo?.webOrderLineItemId
            };
        

            // 4. **  Create user subscription history object **
            const newUserSubsRes = await UserSubscriptionDal.create(newUserSubsObj, client);
            if (!newUserSubsRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_USER_SUBSC);
    
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBSC_CREATED(userId, newUserSubsRes))

            // 5. **  Get subscription **
            const oldSub = await SubscriptionDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_SUBSC_ID, 
                transData?.signedRenewalInfo?.productId, client);
            if (!oldSub) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.SUBSCRIPTION_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBS_SELECTED(oldSub));

            // 6. ** Get user subscription **
            const userSubs = await UserSubscriptionDal.getAllByIndex(
                [
                    {user_id: userId},
                    {subscription_id: oldSub?.id}
                ], client
            )
            if(!userSubs || userSubs.length === 0) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_SUBS_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBS_SELECTED(userSubs));

            if (downgradeOnTrial) {
                const deleteRes = await UserSubscriptionDal.deleteById(userSubs[0].id, client);
                if (!deleteRes) throw new Error(errorMessages?.IOS_WEBHOOK_ERRORS.FAILED_TO_DELETE_SUBSCRIPTION);

                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_DELETED(deleteRes));
            }
          
            
            //  ** Commit transaction **
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));

        } catch (error) {
            console.log('inside catch before release client ')
            //  **  Rollback transaction **
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(eventType, subtype, 
            transData?.signedTransactionInfo?.originalTransactionId, error?.message));
            throw error;
        } finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }

    }

    static async handleCancelPreference(transData, subtype, eventType) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(eventType, 
            subtype))
        const client = await BaseTransactionDal.beginTransaction();
        let userId; 

        try {
            // 1. **  Get User **
            // const userData = await UserDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, transData?.signedTransactionInfo?.originalTransactionId,client);
            const userData = await UserDal.getByIndex(
                CONSTANTS.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, 
                transData?.signedTransactionInfo?.originalTransactionId, 
                client
            );
            if (!userData) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_NOT_FOUND_BY_IOS_TRANS_ID);
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));
            userId = userData?.id;

            // 2. **  Get user subscription **
            const userSubs = await UserSubscriptionDal.getAllByIndex(
                [
                    {user_id: userId},
                    {status: CONSTANTS.PENDING}
                ], client
            )
            if(!userSubs || userSubs.length === 0) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_SUBS_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBS_SELECTED(userSubs));

            // 4. **  Delete subscription **
            const deleteRes = await UserSubscriptionDal.deleteById(userSubs[0].id, client);
            if (!deleteRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_DEL_USER_SUBS);
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBSCRIPTION_DELETED(deleteRes))
            
            // **  Commit transction **
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));

        } catch (error) {
            console.log('inside catch before release client ')
            // **  Rollback transaction **
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(eventType, subtype, 
            transData?.signedTransactionInfo?.originalTransactionId, error?.message));
            throw error;
        } finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }
    }

    static async handleDidChangeRenewalStatusEvent(transData, renewFlag, subtype, eventType ) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(eventType, 
           subtype))
        const client = await BaseTransactionDal.beginTransaction();
        let userId; 

        try {
            // 1. **  Get User **
            // const userData = await UserDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, transData?.signedTransactionInfo?.originalTransactionId, client);
            const userData = await UserDal.getByIndex(
                CONSTANTS.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, 
                transData?.signedTransactionInfo?.originalTransactionId, 
                client
            );
           if (!userData) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_NOT_FOUND_BY_IOS_TRANS_ID);
           logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));
           userId = userData?.id;

           // 2. **  Get subscription **
           const subs = await SubscriptionDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_SUBSC_ID, 
            transData?.signedTransactionInfo?.productId, client);
            if (!subs) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.SUBSCRIPTION_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBS_SELECTED(subs));

            // 3. **  Get user subscription **
            const userSubs = await UserSubscriptionDal.getAllByIndex(
                [
                    {user_id: userId},
                    {subscription_id: subs?.id}
                ], client
            )
            if(!userSubs || userSubs.length === 0) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_SUBS_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBS_SELECTED(userSubs));

            // 4. **  update subscription **
            const userSubsUpdateRes = await UserSubscriptionDal.updateById(userSubs[0]?.id, [
                {column: 'auto_renewal_date', value: !renewFlag ? null : dateFormat(transData?.signedRenewalInfo?.renewalDate)},
                {column: 'auto_renew', value: !renewFlag? false : true},
            ], client)

            if (!userSubsUpdateRes ) throw new Error(errorMessages?.IOS_WEBHOOK_ERRORS.FAILED_TO_UPDATE_USER_SUBS);
            logger.info(CONSTANTS?.IOS_WEBHOOK.MESSAGE.USER_SUBS_UPDATED);
            
            // **  Commit transaction **
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));
            
        } catch (error) {
            console.log('inside catch before release client ')
            //  **  Rollback transaction **
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(eventType, subtype, 
            transData?.signedTransactionInfo?.originalTransactionId, error?.message));
            throw error;
        } finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }
    }

    static async handleSubsRenew(transData, subtype, eventType) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(eventType, subtype))
        const client = await BaseTransactionDal.beginTransaction();
        let userId;
        let updateSubs;

        try {
            // 1. **  Get user **
            // const userData = await UserDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, transData?.signedTransactionInfo?.originalTransactionId,client);
            const userData = await UserDal.getByIndex(
                CONSTANTS.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, 
                transData?.signedTransactionInfo?.originalTransactionId, 
                client
            );
           if (!userData) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_NOT_FOUND_BY_IOS_TRANS_ID);
           logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));
           userId = userData?.id;

            /* Redeeming Offer(if user redeemed it) and keeping record for that user in DB */
            if(transData?.signedRenewalInfo?.offerIdentifier) this.#redeemOfferCode({ identifier: transData?.signedRenewalInfo?.offerIdentifier, userId });
           
            // 2. **  Get subscription **
            const subs = await SubscriptionDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_SUBSC_ID, 
                transData?.signedRenewalInfo?.autoRenewProductId, client);
                if (!subs) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.SUBSCRIPTION_NOT_FOUND);
    
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBS_SELECTED(subs));

            // 3. **  Get user subscription **
            const userSubs = await UserSubscriptionDal.getAllByIndex(
                [
                    {user_id: userId},
                    // {subscription_id: subs?.id}
                ], client
            )
            if(!userSubs || userSubs.length === 0) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_SUBS_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBS_SELECTED(userSubs));
            // ** remove all inactive subscriptions from user subscription -- handle downgrade scenario **
            const inactiveSubs = userSubs.filter(userSubs => userSubs.subscription_id !== subs.id)
            const activeSubs = userSubs.filter(userSubs => userSubs.subscription_id === subs.id)
            for (const subs of inactiveSubs) {
                const userSubsHistoryObj = {
                    user_id: subs.user_id,
                    subscription_id: subs.subscription_id,
                    subscription_date: subs.subscription_date,
                    auto_renewal_date: subs.auto_renewal_date,
                    status: subs.status,
                    ios_original_transaction_id: subs.ios_original_transaction_id,
                    ios_transaction_id: subs.ios_transaction_id,
                    ios_bundle_id: subs.ios_bundle_id,
                    ios_web_order_line_item_id: subs.ios_web_order_line_item_id,
                    auto_renew: subs.auto_renew,
                    expired_date: subs.expired_date,
                    move_at: dateFormatNow()
                };
            
                // **Create user subscription history**
                const historyRes = await UserSubscriptionHistoryDal.create(userSubsHistoryObj, client);
                if (!historyRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_SUBS_HISTORY);
            
                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_HISTORY_CREATED(subs.user_id, historyRes));
            
                // **Delete old user subscription**
                const deleteRes = await UserSubscriptionDal.deleteById(subs.id, client);
                if (!deleteRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_DELETE_SUBSCRIPTION);
            
                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_DELETED(deleteRes));
            }

            updateSubs = activeSubs[0]
            
            // 4. **  Update User subscription **
            await UserSubscriptionDal.updateById(updateSubs?.id, [
                {column: 'status', value: CONSTANTS?.ACTIVE},
                {column: 'auto_renewal_date', value: dateFormat(transData?.signedRenewalInfo?.renewalDate)},
                {column: 'expired_date', value: dateFormat(transData?.signedTransactionInfo?.expiresDate)},
                {column: 'subscription_date', value: dateFormat(transData?.signedRenewalInfo?.recentSubscriptionStartDate)},
            ], client)

            console.log('user subscription updated')

            // 5. **  Payment object created **
            const amount = parseFloat((transData?.signedTransactionInfo?.price/1000).toFixed(3))
            const userPayment = {
                user_id: userId,
                subscription_id: updateSubs?.subscription_id,
                amount: amount,
                currency: transData?.signedTransactionInfo?.currency,
                description: CONSTANTS.IOS_WEBHOOK.COMMON.IOS_EVENT_DESC(eventType, subtype, amount, transData?.signedTransactionInfo?.currency),
                date: dateFormat(transData?.signedRenewalInfo.recentSubscriptionStartDate),
                status: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.STATUS[transData?.status],
                ios_original_transaction_id: transData?.signedTransactionInfo?.originalTransactionId,
                ios_transaction_id: transData?.signedTransactionInfo?.transactionId,
                ios_bundle_id: transData?.signedTransactionInfo?.bundleId,
                ios_web_order_line_item_id: transData?.signedTransactionInfo?.webOrderLineItemId

            };
            
            // 6. **  Payment created **
            const userPaymentRes = await PaymentDal.create(userPayment, client);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.PAYMENT_CREATED(userId, userPaymentRes));

            // 9. **  Update user **
            const updateFields = [
                { column: CONSTANTS.IOS_WEBHOOK.COMMON.SUBSCRIPTION_ID, value: updateSubs?.subscription_id }
            ];
            if (userData?.free_trial_availed && userData?.free_trial_status === CONSTANTS.ACTIVE) {
                updateFields.push({ column: CONSTANTS.IOS_WEBHOOK.COMMON.FREE_TRIAL_STATUS, value: CONSTANTS.EXPIRED });
                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.UPDATE_USER_TRIAL_STATUS(userId, CONSTANTS.EXPIRED));
            }
            const userUpdateRes = await UserDal.updateById(userId, updateFields, client);

            if (!userUpdateRes) throw new Error(errorMessages?.IOS_WEBHOOK_ERRORS.FAILED_TO_UPDATE_USER);
            logger.info(CONSTANTS?.IOS_WEBHOOK.MESSAGE.USER_UPDATED(userId));
    
            // **  Transaction commit  **
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));

        } catch (error) {
            console.log('inside catch before release client ')
            //  **  Transaction rollback **
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(eventType, subtype, 
            transData?.signedTransactionInfo?.originalTransactionId, error?.message));
            throw error;
        } finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }

    }

    static async handleGracePeriod(transData, subtype, eventType) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(eventType, subtype))
        const client = await BaseTransactionDal.beginTransaction();
        let userId;

        try {
            // 1. ** Get User **
            // const userData = await UserDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, transData?.signedTransactionInfo?.originalTransactionId, client);
            const userData = await UserDal.getByIndex(
                CONSTANTS.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, 
                transData?.signedTransactionInfo?.originalTransactionId, 
                client
            );
           if (!userData) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_NOT_FOUND_BY_IOS_TRANS_ID);
           logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));
           userId = userData?.id;

            // 2. **  Get subscription **
            const subs = await SubscriptionDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_SUBSC_ID, 
                transData?.signedRenewalInfo?.productId, client);
                if (!subs) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.SUBSCRIPTION_NOT_FOUND);
    
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBS_SELECTED(subs));

            // 3. **  Get User Subscription **
            const userSubs = await UserSubscriptionDal.getAllByIndex(
                [
                    {user_id: userId},
                    {subscription_id: subs?.id}
                ], client
            )
            if(!userSubs || userSubs.length === 0) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_SUBS_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBS_SELECTED(userSubs));
                // 4. **  Handle grace period **
                await UserSubscriptionDal.updateById(userSubs[0]?.id, [
                    {column: 'status', value: CONSTANTS.IOS_WEBHOOK.IOS_STATUS.STATUS[transData?.status]},
                    {column: 'auto_renewal_date', value: null},
                    {column: 'auto_renew', value: false},
                    {column: 'expired_date', value: dateFormat(transData?.signedRenewalInfo?.gracePeriodExpiresDate)},
                ])
            
            // ** commit transaction **
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));
             
        } catch (error) {
            console.log('inside catch before release client ')
            // **  Rollback transaction **
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(eventType, subtype, 
            transData?.signedTransactionInfo?.originalTransactionId, error?.message));
            throw error;
        }  finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }
    }

    static async handleFailToRenewWithEmptySubType(transData, subtype, eventType) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(eventType, subtype))
        const client = await BaseTransactionDal.beginTransaction();
        let userId;

        try {
            // 1. ** Get User **
            // const userData = await UserDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, transData?.signedTransactionInfo?.originalTransactionId, client);
            const userData = await UserDal.getByIndex(
                CONSTANTS.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, 
                transData?.signedTransactionInfo?.originalTransactionId, 
                client
            );
           if (!userData) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_NOT_FOUND_BY_IOS_TRANS_ID);
           logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));
           userId = userData?.id;

            // 2. **  Get subscription **
            const subs = await SubscriptionDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_SUBSC_ID, 
                transData?.signedRenewalInfo?.productId, client);
                if (!subs) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.SUBSCRIPTION_NOT_FOUND);
    
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBS_SELECTED(subs));

            // 3. **  Get User Subscription **
            const userSubs = await UserSubscriptionDal.getAllByIndex(
                [
                    {user_id: userId},
                    {subscription_id: subs?.id}
                ], client
            )
            if(!userSubs || userSubs.length === 0) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_SUBS_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBS_SELECTED(userSubs));
               
            // **  Prepare user subscription history object **
                const userSubsHistoryObj = {
                    user_id: userSubs[0].user_id,
                    subscription_id: userSubs[0].subscription_id,
                    subscription_date: userSubs[0].subscription_date,
                    auto_renewal_date: userSubs[0].auto_renewal_date,
                    status: userSubs[0].status,
                    ios_original_transaction_id: userSubs[0].ios_original_transaction_id,
                    ios_transaction_id: userSubs[0].ios_transaction_id,
                    ios_bundle_id: userSubs[0].ios_bundle_id,
                    ios_web_order_line_item_id: userSubs[0].ios_web_order_line_item_id,
                    auto_renew: userSubs[0].auto_renew,
                    expired_date: userSubs[0].expired_date,
                    move_at: dateFormatNow() ,
                    reason: 'did fail to renew event with subtype: empty, apple unable to get payment in billing retry period so subscription expired',
                };

                // 5 **  Create user subscription history  **
                const historyRes = await UserSubscriptionHistoryDal.create(userSubsHistoryObj, client);
                if (!historyRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_SUBS_HISTORY);
    
                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_HISTORY_CREATED(userId, historyRes));
        
                // 6 ** Delete user subscription entry **
                const deleteRes = await UserSubscriptionDal.deleteById(userSubs[0].id, client);
                if (!deleteRes) throw new Error(errorMessages?.IOS_WEBHOOK_ERRORS.FAILED_TO_DELETE_SUBSCRIPTION);
    
                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_DELETED(deleteRes));

            // ** commit transaction **
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));
             
        } catch (error) {
            console.log('inside catch before release client ')
            // **  Rollback transaction **
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(eventType, subtype, 
            transData?.signedTransactionInfo?.originalTransactionId, error?.message));
            throw error;
        }  finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }
    }

    static async handleExpiredEvent(transData, subtype, eventType) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(eventType, subtype))
        const client = await BaseTransactionDal.beginTransaction();
        let userId;
        try {
            // 1. **  Get user  **
            // const userData = await UserDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, transData?.signedTransactionInfo?.originalTransactionId, client);
            const userData = await UserDal.getByIndex(
                CONSTANTS.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, 
                transData?.signedTransactionInfo?.originalTransactionId, 
                client
            );
            if (!userData) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_NOT_FOUND_BY_IOS_TRANS_ID);
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));
            userId = userData?.id;

            // 2. ** Fetch new subscription id **
            const subs = await SubscriptionDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_SUBSC_ID, 
                transData?.signedRenewalInfo?.productId, client);
                if (!subs) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.SUBSCRIPTION_NOT_FOUND);
    
            // 3. ** Fetch user subscriptions **
            const userSubs = await UserSubscriptionDal.getAllByIndex(
                [
                    {user_id: userId},
                    {subscription_id: subs.id},
                ], client)
            if(!userSubs || userSubs.length === 0) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_SUBS_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBS_SELECTED(userSubs));

            /** handle substype BILLING_RETRY */
            if(subtype === CONSTANTS.IOS_WEBHOOK.EVENT.SUBTYPE.BILLING_RETRY) {
                logger.info('HANDLE BILLING RETRY INSIDE EXPIRED TYPE: NOTHING TO DO ALREADY REMOVED USER SUBS FROM DB')
            }
            else {
                logger.info('HANDLE EXPIRED WITH SUBTYPE: VOLUNTARY | PRICE CHANGE or some other reason')
                // ** 4. remove user subscription and push into user subscription history **
                const userSubsHistoryObj = {
                    user_id: userSubs[0].user_id,
                    subscription_id: userSubs[0].subscription_id,
                    subscription_date: userSubs[0].subscription_date,
                    auto_renewal_date: userSubs[0].auto_renewal_date,
                    status: userSubs[0].status,
                    ios_original_transaction_id: userSubs[0].ios_original_transaction_id,
                    ios_transaction_id: userSubs[0].ios_transaction_id,
                    ios_bundle_id: userSubs[0].ios_bundle_id,
                    ios_web_order_line_item_id: userSubs[0].ios_web_order_line_item_id,
                    auto_renew: userSubs[0].auto_renew,
                    expired_date: userSubs[0].expired_date,
                    
                    move_at: dateFormatNow(), // Add a timestamp for tracking,
                    reason: `user subscription removed on EXPIRED event with subtype ${subtype}`
                };

                // 5. **  Create subscription history object **
                const historyRes = await UserSubscriptionHistoryDal.create(userSubsHistoryObj, client);
                if (!historyRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_SUBS_HISTORY);
        
                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_HISTORY_CREATED(userId, historyRes));

                // 6. ** Delete old subscription entry **
                const deleteRes = await UserSubscriptionDal.deleteById(userSubs[0].id, client);
                if (!deleteRes) throw new Error(errorMessages?.IOS_WEBHOOK_ERRORS.FAILED_TO_DELETE_SUBSCRIPTION);
                logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_DELETED(deleteRes));

                
                const remainSubs = await UserSubscriptionDal.getAllByIndex(
                    [
                        {user_id: userId}
                    ], client)
                    if(remainSubs && remainSubs.length === 0) {
                        // 9. **  Update user **    
                        const updateFields = [
                            { column: CONSTANTS.IOS_WEBHOOK.COMMON.SUBSCRIPTION_BUYING_PLATFORM, value: null },
                            {column: CONSTANTS.IOS_WEBHOOK.COMMON.SUBSCRIPTION_ID, value: 1} , // FETCH FROM SUBSCRIPTIONS TO GET FREE SUBSCRIPTION ID AND ASSIGN IT
                            {column: CONSTANTS.IOS_WEBHOOK.COMMON.IS_PREMIUM, value: false },
                            {column: CONSTANTS.IOS_WEBHOOK.COMMON.HEART, value: 10} 
                        ];
                        if (userData?.free_trial_availed && userData?.free_trial_status === CONSTANTS.ACTIVE) {
                            updateFields.push({ column: CONSTANTS.IOS_WEBHOOK.COMMON.FREE_TRIAL_STATUS, value: CONSTANTS.EXPIRED });
                            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.UPDATE_USER_TRIAL_STATUS(userId, CONSTANTS.EXPIRED));
                        }
                        const userUpdateRes = await UserDal.updateById(userId, updateFields, client);
                        if (!userUpdateRes) throw new Error(errorMessages?.IOS_WEBHOOK_ERRORS.FAILED_TO_UPDATE_USER);
                        logger.info(CONSTANTS?.IOS_WEBHOOK.MESSAGE.USER_UPDATED(userId));
                    }
            }

            // Send Notification

            // **  Commit transaction **
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));
             
        } catch (error) {
            console.log('inside catch before release client ')
            // **  Rollback transaction **
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(eventType, subtype, 
            transData?.signedTransactionInfo?.originalTransactionId, error?.message));
            throw error;
        }  finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }
    }

    static async handleGracePeriodExpiredEvent(transData, subtype, eventType) {
        logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_STARTED(eventType, subtype))
        const client = await BaseTransactionDal.beginTransaction();
        let userId;
        try {
            // 1. **  Get user  **
            // const userData = await UserDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, transData?.signedTransactionInfo?.originalTransactionId, client);
            const userData = await UserDal.getByIndex(
                CONSTANTS.IOS_WEBHOOK.COMMON.IOS_TRANSACTION_ID, 
                transData?.signedTransactionInfo?.originalTransactionId, 
                client
            );
            if (!userData) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_NOT_FOUND_BY_IOS_TRANS_ID);
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SELECTED(userData));
            userId = userData?.id;

            // 2. ** Fetch new subscription id **
            const subs = await SubscriptionDal.getByIndex(CONSTANTS?.IOS_WEBHOOK.COMMON.IOS_SUBSC_ID, 
                transData?.signedRenewalInfo?.productId, client);
                if (!subs) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.SUBSCRIPTION_NOT_FOUND);
    
            // 3. ** Fetch user subscriptions **
            const userSubs = await UserSubscriptionDal.getAllByIndex(
                [
                    {user_id: userId},
                    {subscription_id: subs.id},
                ], client)
            if(!userSubs || userSubs.length === 0) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.USER_SUBS_NOT_FOUND);

            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.USER_SUBS_SELECTED(userSubs));
            
            // ** 4. remove user subscription and push into user subscription history **
            const userSubsHistoryObj = {
                user_id: userSubs[0].user_id,
                subscription_id: userSubs[0].subscription_id,
                subscription_date: userSubs[0].subscription_date,
                auto_renewal_date: userSubs[0].auto_renewal_date,
                status: userSubs[0].status,
                ios_original_transaction_id: userSubs[0].ios_original_transaction_id,
                ios_transaction_id: userSubs[0].ios_transaction_id,
                ios_bundle_id: userSubs[0].ios_bundle_id,
                ios_web_order_line_item_id: userSubs[0].ios_web_order_line_item_id,
                auto_renew: userSubs[0].auto_renew,
                expired_date: userSubs[0].expired_date,
                
                move_at: dateFormatNow(), // Add a timestamp for tracking,
                reason: `user subscription removed on GRACE PERIOD EXPIRED event `
            };

            // 5. **  Create subscription history object **
            const historyRes = await UserSubscriptionHistoryDal.create(userSubsHistoryObj, client);
            if (!historyRes) throw new Error(errorMessages.IOS_WEBHOOK_ERRORS.FAILED_TO_CREATE_SUBS_HISTORY);
    
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_HISTORY_CREATED(userId, historyRes));

            // 6. ** Delete old subscription entry **
            const deleteRes = await UserSubscriptionDal.deleteById(userSubs[0].id, client);
            if (!deleteRes) throw new Error(errorMessages?.IOS_WEBHOOK_ERRORS.FAILED_TO_DELETE_SUBSCRIPTION);
            logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.SUBSCRIPTION_DELETED(deleteRes));

            
            const remainSubs = await UserSubscriptionDal.getAllByIndex(
                [
                    {user_id: userId}
                ], client)
                if(remainSubs && remainSubs.length === 0) {
                    // 9. **  Update user **
                    const updateFields = [
                        { column: CONSTANTS.IOS_WEBHOOK.COMMON.SUBSCRIPTION_BUYING_PLATFORM, value: null },
                        { column: CONSTANTS.IOS_WEBHOOK.COMMON.SUBSCRIPTION_ID, value: 1 } // FETCH FROM SUBSCRIPTIONS TO GET FREE SUBSCRIPTION ID AND ASSIGN IT
                    ];
                    
                    // Add free trial status update if user had free trial
                    if (userData?.free_trial_availed && userData?.free_trial_status === CONSTANTS.ACTIVE) {
                        updateFields.push({ column: CONSTANTS.IOS_WEBHOOK.COMMON.FREE_TRIAL_STATUS, value: CONSTANTS.EXPIRED });
                        logger.info(CONSTANTS.IOS_WEBHOOK.MESSAGE.UPDATE_USER_TRIAL_STATUS(userId, CONSTANTS.EXPIRED));
                    }
                    const userUpdateRes = await UserDal.updateById(userId, updateFields, client);
                    if (!userUpdateRes) throw new Error(errorMessages?.IOS_WEBHOOK_ERRORS.FAILED_TO_UPDATE_USER);
                    logger.info(CONSTANTS?.IOS_WEBHOOK.MESSAGE.USER_UPDATED(userId));
                }

            // Send Notification

            // **  Commit transaction **
            await BaseTransactionDal.commitTransaction(client);
            logger.info(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ENDED(eventType, subtype));
             
        } catch (error) {
            console.log('inside catch before release client ')
            // **  Rollback transaction **
            await BaseTransactionDal.rollbackTransaction(client);
            logger.error(CONSTANTS.IOS_WEBHOOK.COMMON.IOS_WEBHOOK_EVENT_ERROR(eventType, subtype, 
            transData?.signedTransactionInfo?.originalTransactionId, error?.message));
            throw error;
        }  finally {
            logger.info("Releasing client in finally...");
            if (client && !client._ending) {
                client.release();
            }
        }
    }
    
}

module.exports = { WebhookService }
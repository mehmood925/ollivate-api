const jwt = require('jsonwebtoken');

class WebhookService{
    static handleAppleIAPNotifications(payload){
        payload.data.signedTransactionInfo = jwt.decode(payload.data?.signedTransactionInfo);
        payload.data.signedRenewalInfo = jwt.decode(payload.data?.signedRenewalInfo);
        
        console.log("Received Notification payload:", payload);
        
        switch (payload.notificationType) {
            case "SUBSCRIBED":
                switch (payload.subtype) {
                    case "INITIAL_BUY":
                        console.log("User completed an initial subscription purchase.");
                       
                        break;
                    default:
                        console.log("Unknown subtype for SUBSCRIBED:", payload.subtype);
                }
                break;
            case "DID_CHANGE_RENEWAL_PREF":
                switch(payload.subtype){
                    case "DOWNGRADE":
                        console.log("User downgraded their subscription.");
                        break;
                    case "UPGRADE":
                        console.log("User upgraded their subscription.");
                        break;
                    default:
                        console.log("Unknown subtype for DID_CHANGE_RENEWAL_PREF:", payload.subtype); 
                }
                break;

            case "DID_RENEW":
                console.log("Subscription successfully auto-renewed.");
                const renewalExpirationDate = payload.data.expires_date;
                console.log("Renewal expiration date:", renewalExpirationDate);
                break;
        
            case "DID_FAIL_TO_RENEW":
                console.log("Subscription failed to renew due to a billing issue.");
                const isInBillingRetry = payload.data.is_in_billing_retry_period;
                const gracePeriodExpires = payload.data.grace_period_expires_date;
                if (isInBillingRetry) {
                    console.log("Subscription is in billing retry period. Grace period expires:", gracePeriodExpires);
                }
                break;
        
            case "CANCEL":
                console.log("Subscription canceled.");
                switch (payload.subtype) {
                    case "VOLUNTARY":
                        console.log("User voluntarily canceled the subscription.");
                        break;
                    case "BILLING_ERROR":
                        console.log("Subscription canceled due to a billing error.");
                        break;
                    default:
                        console.log("Unknown subtype for CANCEL:", payload.subtype);
                }
                break;
        
            case "GRACE_PERIOD_EXPIRED":
                console.log("User didn't resolve billing issues before grace period ended.");
                break;
        
            case "REFUND":
                console.log("User received a refund, and the subscription was revoked.");
                break;
        
            case "REVOKE":
                console.log("Subscription was revoked due to fraud or other issues.");
                break;
        
            case "RENEWAL_EXTENDED":
                console.log("Apple extended the user's renewal date.");
                const extendedExpirationDate = payload.data.expires_date;
                console.log("Extended expiration date:", extendedExpirationDate);
                break;
        
            default:
                console.error("Unknown notification type:", payload.notificationType);
        }
    }
}

module.exports = { WebhookService }
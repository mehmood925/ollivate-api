const { CONSTANTS } = require('../constant/constant');
const { SubscriptionDal } = require('../dal/subscriptions');
const { EmailService } = require('./email');

async function sendEmailNotification(userSubs, userData, eventType) {
    const subscription = await SubscriptionDal.getSubscriptionById(userSubs.subscription_id);
    const emailContent = CONSTANTS.EMAIL_NOTIFICATIONS[eventType];
    if (!emailContent) {
        throw new Error(`Email template for event type "${eventType}" not found.`);
    }
    const body = emailContent.BODY(userData, subscription);
    const subject = emailContent.SUBJECT;
    const email = userData.email;
    await EmailService.sendEmail({
        email,
        subject,
        body,
    });
}
module.exports = { sendEmailNotification };

const { NotificationsDal, UserDal } = require('../dal');
const { sendTwilioSms } = require('./sms');
const { EmailService } = require('./email');
const { logger } = require('./logger');
const RedisCache = require('../utils/cache');
const { CONSTANTS } = require('../constant/constant');

async function inactivityNotifications() {
  try {
    const list = await RedisCache.getListWithModuleStart(
      CONSTANTS.USER_RESPONSE_TIMESTAMPS,
    );
    if (!list) return null;
    const data = list.map((item) => JSON.parse(item));
    const currentTime = new Date(Date.now()).getTime();
    const oneHour = 3600000;
    const ranges = [
      { start: currentTime - oneHour * 48, end: currentTime - oneHour * 24 },
      { start: currentTime - oneHour * 72, end: currentTime - oneHour * 48 },
      { start: currentTime - oneHour * 96, end: currentTime - oneHour * 72 },
      { start: currentTime - oneHour * 120, end: currentTime - oneHour * 96 },
      { start: currentTime - oneHour * 144, end: currentTime - oneHour * 120 },
    ];

    const range1 = [];
    const range2 = [];
    const range3 = [];
    const range4 = [];
    const range5 = [];

    // Function to categorize data into ranges
    data.forEach((item) => {
      const timestamp = item.timestamp;

      if (timestamp >= ranges[0].start && timestamp <= ranges[0].end) {
        range1.push(item);
      } else if (timestamp >= ranges[1].start && timestamp <= ranges[1].end) {
        range2.push(item);
      } else if (timestamp >= ranges[2].start && timestamp <= ranges[2].end) {
        range3.push(item);
      } else if (timestamp >= ranges[3].start && timestamp <= ranges[3].end) {
        range4.push(item);
      } else if (timestamp >= ranges[4].start && timestamp <= ranges[4].end) {
        range5.push(item);
      }
    });

    const notifications = await NotificationsDal.getInactivityNotifications();
    const smsNotifications = notifications.filter(
      (notification) => notification.notification_type === 'sms',
    );
    const emailNotifications = notifications.filter(
      (notification) => notification.notification_type === 'email',
    );
    const [range1Emails] = emailNotifications.filter(
      (notification) => notification.title === '24 Hours Inactivity',
    );
    const [range2Emails] = emailNotifications.filter(
      (notification) => notification.title === '48 Hours Inactivity',
    );
    const [range3Emails] = emailNotifications.filter(
      (notification) => notification.title === '72 Hours Inactivity',
    );
    const [range4Emails] = emailNotifications.filter(
      (notification) => notification.title === '96 Hours Inactivity',
    );
    const [range5Emails] = emailNotifications.filter(
      (notification) => notification.title === '120 Hours Inactivity',
    );
    const [range1Sms] = smsNotifications.filter(
      (notification) => notification.title === '24 Hours Inactivity',
    );
    const [range2Sms] = smsNotifications.filter(
      (notification) => notification.title === '48 Hours Inactivity',
    );
    const [range3Sms] = smsNotifications.filter(
      (notification) => notification.title === '72 Hours Inactivity',
    );
    const [range4Sms] = smsNotifications.filter(
      (notification) => notification.title === '96 Hours Inactivity',
    );
    const [range5Sms] = smsNotifications.filter(
      (notification) => notification.title === '120 Hours Inactivity',
    );
   
    await sendNotifications({
      emailRanges: [
        range1Emails,
        range2Emails,
        range3Emails,
        range4Emails,
        range5Emails,
      ],
      smsRanges: [range1Sms, range2Sms, range3Sms, range4Sms, range5Sms],
      userRanges: [range1, range2, range3, range4, range5],
    });

    return emailNotifications;
  } catch (error) {
    logger.error(error.message);
  }
}

async function sendNotifications(params) {
  try {
    const { emailRanges, smsRanges, userRanges } = params;
    Promise.all(
      userRanges.map(async (users, index) => {
        Promise.all(
          users.map(async (userObj) => {
            const user = await UserDal.getByIndex('email', userObj.email);
            if (user && user?.email_notifications) {
              const template = emailRanges[index].template.replace(
                'studentName',
                user.display_name,
              );
              const isEmailSent = await RedisCache.get(
                CONSTANTS.INACTIVITY_EMAIL_SENT,
                userObj.email,
              );
              if (!isEmailSent) {
                EmailService.sendEmail({
                  email: userObj.email,
                  subject: emailRanges[index].subject,
                  body: template,
                });
                RedisCache.setWithExpiry(
                  CONSTANTS.INACTIVITY_EMAIL_SENT,
                  userObj.email,
                  1,
                  CONSTANTS.INACTIVITY_NOTIFICATIONS_24H,
                );
              }
            }
            if (user && user?.sms_notifications) {
              const template = smsRanges[index].template.replace(
                'studentName',
                user.display_name,
              );
              const isSmsSent = await RedisCache.get(
                CONSTANTS.INACTIVITY_SMS_SENT,
                userObj.phone,
              );
              if (!isSmsSent) {
                await sendTwilioSms(userObj.phone, template);
                RedisCache.setWithExpiry(
                  CONSTANTS.INACTIVITY_SMS_SENT,
                  userObj.phone,
                  1,
                  CONSTANTS.INACTIVITY_NOTIFICATIONS_24H,
                );
              }
            }
          }),
        );
      }),
    );

    return true;
  } catch (error) {
    logger.error(error.message);
  }
}

module.exports = { inactivityNotifications };

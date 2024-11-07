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

    const range1 = [];
    const range2 = [];
    const range3 = [];
    const range4 = [];
    const range5 = [];

    // Function to categorize data into ranges
    data.forEach((item) => {
      const timestamp = item.timestamp;

      let differenceInHours =
        Math.abs(currentTime - timestamp) / (1000 * 60 * 60);

      if (differenceInHours >= 24 && differenceInHours < 48) {
        range1.push(item);
      } else if (differenceInHours >= 48 && differenceInHours < 72) {
        range2.push(item);
      } else if (differenceInHours >= 72 && differenceInHours < 96) {
        range3.push(item);
      } else if (differenceInHours >= 96 && differenceInHours < 120) {
        range4.push(item);
      } else if (differenceInHours >= 120 && differenceInHours < 144) {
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

    range1.forEach((obj) => {
      console.log({ _24_48_user_email: obj.email });
    });
    range2.forEach((obj) => {
      console.log({ _48_72_user_email: obj.email });
    });
    range3.forEach((obj) => {
      console.log({ _72_96_user_email: obj.email });
    });
    range4.forEach((obj) => {
      console.log({ _96_120_user_email: obj.email });
    });
    range5.forEach((obj) => {
      console.log({ _120_144_user_email: obj.email });
    });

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
    console.log('===== INSIDE SEND NOTIFICATION FUNCTION ======');
    const { emailRanges, smsRanges, userRanges } = params;
    for (let i = 0; i < userRanges.length; i++) {
      let index = i;
      let users = userRanges[index];
      console.log(`===== PROCESSING RANGE ${i + 1} ======`);
      for (let userObj of users) {
        const user = await UserDal.getByIndex('email', userObj.email);
        console.log(`      USER EMAIL ${user?.email}`);
        console.log(`      USER PHONE ${user?.phone}`);
        console.log(`      USER EMAIL PREF ${user?.email_notifications}`);
        if (user) {
          if (user.email_notifications) {
            const template = emailRanges[index].template.replace(
              'studentName',
              user.display_name,
            );
            const isEmailSent = await RedisCache.get(
              CONSTANTS.INACTIVITY_EMAIL_SENT,
              user.email,
            );
            console.log(
              `      SYSTEM ALREADY SEND THIS EMAIL NOTIFICAITON TO THIS USER ${isEmailSent}`,
            );
            if (!isEmailSent) {
              EmailService.sendEmail({
                email: user.email,
                subject: emailRanges[index].subject,
                body: template,
              });
              console.log(
                `      SENDING INACTIVITY EMAIL NOTIFICAITON TO USER ${user.email}`,
              );
              RedisCache.setWithExpiry(
                CONSTANTS.INACTIVITY_EMAIL_SENT,
                user.email,
                1,
                CONSTANTS.INACTIVITY_NOTIFICATIONS_24H,
              );
            }
          }
          console.log(`      USER SMS PREF ${user?.sms_notifications}`);
          if (user.sms_notifications) {
            const template = smsRanges[index].template.replace(
              'studentName',
              user.display_name,
            );
            const isSmsSent = await RedisCache.get(
              CONSTANTS.INACTIVITY_SMS_SENT,
              userObj.phone,
            );
            console.log(
              `      SYSTEM ALREADY SEND THIS SMS NOTIFICAITON TO THIS USER ${isSmsSent}`,
            );
            if (!isSmsSent) {
              console.log(
                `      SENDING INACTIVITY SMS NOTIFICAITON TO USER ${user.phone}`,
              );
              await sendTwilioSms(user.phone, template);
              RedisCache.setWithExpiry(
                CONSTANTS.INACTIVITY_SMS_SENT,
                user.phone,
                1,
                CONSTANTS.INACTIVITY_NOTIFICATIONS_24H,
              );
            }
          }
        } else {
          console.log(
            `      USER NOT FOUND IN DATABASE WITH EMAIL ${userObj.email}`,
          );
        }
      }
    }
    return true;
  } catch (error) {
    console.log(
      '-=-=-=-=-=-=-=- ERROR WHILE PROCESSING INACTIVITY NOTIFICATIONS =-=-=-=-=-=-=-=-=-',
    );
    console.log(error.message);
  }
}

module.exports = { inactivityNotifications };

const admin = require('firebase-admin');
const serviceAccount = require('../../firebaseServiceAccountKey.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

class FcmService {
  static async sendPushNotification(params) {
    const { message, title, tokens } = params;
    if (!Array.isArray(tokens) || tokens.length === 0) {
      throw new Error('No FCM tokens provided.');
    }

    const payload = {
      notification: {
        title,
        body: message,
      },
    };

    try {
      const response = await admin.messaging().sendEachForMulticast({
        tokens,
        ...payload,
      });

      console.log('Notifications sent:', response.successCount);
      console.log('Failures:', response.failureCount);
      return response;
    } catch (err) {
      console.error('Error sending push notifications:', err);
      throw err;
    }
  }
}
module.exports = { FcmService };

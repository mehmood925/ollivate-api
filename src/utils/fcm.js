const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      type: process.env.FIREBASE_TYPE,
      project_id: process.env.FIREBASE_PROJECT_ID,
      private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
      private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      client_email: process.env.FIREBASE_CLIENT_EMAIL,
      client_id: process.env.FIREBASE_CLIENT_ID,
      auth_uri: process.env.FIREBASE_AUTH_URI,
      token_uri: process.env.FIREBASE_TOKEN_URI,
      auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_CERT_URL,
      client_x509_cert_url: process.env.FIREBASE_CLIENT_CERT_URL,
      universe_domain: process.env.FIREBASE_UNIVERSE_DOMAIN,
    }),
  });
}
class FcmService {

  static sanitizeFCMData(data) {
    const sanitized = {};
  
    for (const key in data) {
      if (!data.hasOwnProperty(key)) continue;
  
      const value = data[key];
      sanitized[key] = typeof value === 'string' ? value : JSON.stringify(value);
    }
  
    return sanitized;
  }

  static async sendPushNotification(params) {
    const { message, title, tokens, data } = params;
    if (!Array.isArray(tokens) || tokens.length === 0) {
      throw new Error('No FCM tokens provided.');
    }
    const payload = {
      notification: { 
        title,
        body: message,
      },
      data: this.sanitizeFCMData(data)
    };

    try {
      const response = await admin.messaging().sendEachForMulticast({
        tokens,
        ...payload,
      });

      console.log('Notifications sent:', response.successCount);
      console.log('Failures:', response.failureCount);
      console.log({response: response.responses[0]})
      return response;
    } catch (err) {
      console.error('Error sending push notifications:', err);
      throw err;
    }
  }
}
module.exports = { FcmService };

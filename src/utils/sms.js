require('dotenv').config();
const awsSMSidKey = 'TwilioAccountSID';
const awsSMAuthTokenKey = 'TwilioAuthToken';
const twilio = require('twilio');
const {
  SecretsManagerClient,
  GetSecretValueCommand,
} = require('@aws-sdk/client-secrets-manager');
const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');
const { logger } = require('./logger');

const secretsManager = new SecretsManagerClient({
  region: process.env.AWS_REGION,
});

async function getSecretValue(secretName) {
  try {
    const command = new GetSecretValueCommand({ SecretId: secretName });
    const data = await secretsManager.send(command);

    if ('SecretString' in data) {
      return JSON.parse(data.SecretString);
    } else {
      const buff = Buffer.from(data.SecretBinary, 'base64');
      return buff.toString('ascii');
    }
  } catch (err) {
    console.error(`Error retrieving secret ${secretName}:`, err);
    throw new Error(err?.message || 'Error in getSecretValue');
  }
}

const snsClient = new SNSClient({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const sendSnsSms = async (phoneNumber, message) => {
  try {
    const params = {
      Message: message,
      PhoneNumber: phoneNumber,
    };

    const command = new PublishCommand(params);
    const data = await snsClient.send(command);

    logger.info(`Message sent successfully to ${phoneNumber}`);
    return data;
  } catch (error) {
    logger.info(`Error sending message to ${phoneNumber}:`);
    logger.info(error.message);
    throw error;
  }
};

const sendTwilioSms = async (phoneNumber, message) => {
  try {
    const data = await getSecretValue();

    const accountSid = data[awsSMSidKey];
    const authToken = data[awsSMAuthTokenKey];
    const twilioNumber = process.env.TWILIO_PHONE_NUMBER;
    const client = twilio(accountSid, authToken);

    const _message = await client.messages.create({
      body: message,
      from: twilioNumber,
      to: phoneNumber,
    });
    return _message;
  } catch (error) {
    console.error('Failed to send message:', error);
  }
};

module.exports = { sendSnsSms, sendTwilioSms };

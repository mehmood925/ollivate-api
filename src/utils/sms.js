require('dotenv').config();
const AWS = require('aws-sdk');

AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION,
});

const sns = new AWS.SNS();

const sendSMS = async (phoneNumber, message) => {
  const params = {
    Message: message,
    PhoneNumber: phoneNumber,
  };

  try {
    const data = await sns.publish(params).promise();
    console.log(
      `Message sent to ${phoneNumber} with MessageID: ${data.MessageId}`,
    );
    return data;
  } catch (error) {
    console.error(`Error sending message to ${phoneNumber}: ${error}`);
    throw error;
  }
};

module.exports = { sendSMS };

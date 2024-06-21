require('dotenv').config();
module.exports = {
  CONSTANTS: {
    FORGET_EMAIL_SUBJECT: 'Password Reset Link',
    FORGET_EMAIL_BODY: `PLEASE use this link to reset your account password`,
    FORGET_PASSWORD_CODE_EXPIRY_IN_SECONDS: 180,
    RESET_PASSWORD_ENDPOINT_EXPIRY_IN_SECONDS: 300,
  },
};

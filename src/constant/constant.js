require('dotenv').config();

module.exports = {
  CONSTANTS: {
    FORGET_EMAIL_SUBJECT: 'Password Reset Link',
    FORGET_EMAIL_BODY: `PLEASE use this link to reset your account password`,
    EMAIL_VERIFICATION_SUBJECT: `Please Verify Your Email`,
    FORGET_PASSWORD_SUBJECT: `Reset Your Password`,
    EMAIL_CONFIRMATION_CODE_EXPIRY_TIME_IN_SECONDS: 180,
    USER_REFRESH_TOKEN_EXPIRY_IN_SECONDS: 300,
    FORGET_PASSWORD_CODE_EXPIRY_IN_SECONDS: 180,
    RESET_PASSWORD_ENDPOINT_EXPIRY_IN_SECONDS: 300,
    USER_EMAIL_OTP_ATTEMPTS: 'USER_EMAIL_OTP_ATTEMPTS',
    BLOCKED_USERS: 'BLOCKED_USERS',
    USER_REFRESH_TOKENS: 'USER_REFRESH_TOKENS',
    FORGET_PASSWORD_CODE_TRIES: 'FORGET_PASSWORD_CODE_TRIES',
    REFRESH_TOKEN_EXPIRY_DAYS: 15,
    // BLOCK_USER_TEMPORARY_IN_SECONDS: 3600,
    // Temporarily updated the time for some testing, will change it to 3600.
    BLOCK_USER_TEMPORARY_IN_SECONDS: 120,
    DOMAIN: 'domain',
    CORRECT: 'correct',
    INCORRECT: 'incorrect',
    NEW: 'new',
    LEARN: 'learn',
    REVISED: 'revised',
    COMPLETED: 'completed',
    REVISED11: 'revised11',
    REVISED18: 'revised18',
    REVISED48: 'revised48',
    MASTER: 'master',
  },
};

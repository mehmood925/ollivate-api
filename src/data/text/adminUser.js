require('dotenv').config();

const getAdminUsers = () => [
  {
    role: 'admin',
    email_verified: true,
    terms_and_conditions_accepted: true,
    first_name: process.env.ADMIN_NAME.split(' ')[0],
    last_name: process.env.ADMIN_NAME.split(' ')[1],
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    display_name: process.env.ADMIN_NAME,
    is_active: true,
    created_by: null,
    updated_by: null,
    xp_achieved: 0,
    position: 'initial',
    last_active_time: 0,
    streak_days: 0,
    email_verification_otp: 0,
    email_verification_otp_expiry: 0,
    forget_password_otp: null,
    forget_password_otp_expiry: null,
    forget_password_otp_verified: false,
    email_notifications: true,
    reset_password_expiry: null,
    onboarding_status: 'completed',
    onboarding_stage: 4,
    is_streak_notification_sent: false,
  },
];

module.exports = { getAdminUsers };

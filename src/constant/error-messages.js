module.exports = {
  SAMPLE_ERROR: {
    message: 'Sample Message',
  },
  AUTH_TOKEN_EXPIRED: {
    message: 'Auth Token Expired',
    code: 401,
  },
  RESET_PASS_LINK_EXPIRED: {
    message: 'Reset password link Expired',
  },
  TOKEN_FAILED: {
    message: 'Could not verify the token',
  },
  USER_ALREADY_EXISTS: {
    message: 'An account with this email already exists!',
  },
  INVALID_EMAIL_PASSWORD: {
    message: 'Invalid email or password provided!',
  },
  INVALID_PASSWORD: {
    message: 'Incorrect password!',
  },
  CANNOT_USE_OLD_PASSWORD: {
    message: 'You cannot set your current password as your new password!',
  },
  AUTH_TOKEN_REQUIRED: {
    message: 'Auth Token is required!',
  },
  AUTH_TOKEN_INVALID: {
    message: 'Auth Token is invalid!',
    code: 401,
  },
  CANNOT_DELETE_LOGGED_USER: {
    message: 'Cannot delete logged user!',
  },
  INVALID_PARAMETERS: {
    message: 'Invalid parameters.',
  },
  RECORD_NOT_FOUND: {
    message: 'Record not found.',
  },
  BRUTE_FORCE_PREVENTION: {
    message: 'Please wait for 10 seconds and then try again.',
  },
  AUTH_CODE_INVALID: {
    message: 'Incorrect code. Please try again.',
  },
  BLOCK_USER: {
    message: 'User is blocked. Please try again later!',
  },
  USER_IS_BLOCKED: {
    message: 'User blocked due to multiple failed attempts.',
  },
  VERIFY_EMAIL: {
    message: 'Your email is not verified. Please verify your email first.',
  },
  ALREADY_VERIFIED_EMAIL: {
    message: 'User already verified. Please sign-in to proceed.',
  },
  RESEND_CODE: {
    message: 'Code Expired. Please resend code.',
  },
  WRONG_CODE: {
    message: 'Incorrect Code',
  },
  CODE_EXPIRED: {
    message: 'Code Expired',
  },
  CANNOT_RESET: {
    message: 'Cannot reset password',
  },
  CANNOT_RESEND_CODE: {
    message: 'OTP not expired. Please wait before requesting a new code.',
  },
  ERROR_SEEDING_DATA: {
    message: 'Error in seeding',
  },
  ERROR_SAVING_QUESTIONS: {
    message: 'Error in saving questions. Please contact your administartor.',
  },
  USER_TAG_ALREADY_EXISTS: {
    message: 'A user with this tag already exists.',
  },
  AUTH_HEADER_REQUIRED: {
    message: 'Authorization header is required',
  },
  UNAUTHENTICATED: {
    code: 401,
    message: 'Authentication failure!',
  },
  ACCOUNT_DEACTIVATED: {
    code: 401,
    message:
      'Your account has been deactivated. If you believe this is a mistake, please contact our support team for assistance.',
  },
  ERROR_IN_UPLOADING_DATA: {
    message: 'Error in uploading file',
  },
  ERROR_IN_FETCHING_HISTORY: {
    message: 'Record not found. Please contact your administrator.',
  },
  FILE_NOT_FOUND: {
    message: 'File not found',
  },
  INVALID_URL: {
    message: 'Invalid URL',
  },
  USE_DIFFERENT_NAME: {
    message: 'Please use a different name',
  },
  DOMAIN_NOT_FOUND: {
    message: 'Domain not found',
  },
  CATEGORY_NOT_FOUND: {
    message: 'Category not found',
  },
  QUESTION_ALREADY_EXISTS: {
    message:
      'This question already exists. Please verify the details and try again with a different question.',
  },
  ERROR_CREATING_QUESTION: {
    message: 'Error in creating question. Please try again later.',
  },
  LESSON_ID_REQUIRED: {
    message: 'Lesson Id is required while updating topic.',
  },
  USER_NOT_FOUND: {
    message: 'User not found.',
  },
  DASHBOARD_CRON_ERROR: {
    message: 'Dashboard Cron Job Error',
  },
  INACTIVITY_NOTIFICATION_CRON_ERROR: {
    message: 'Inavtivity Notification Cron Job Error',
  },
  INVALID_REGISTRATION_CODE: {
    message: 'Incorrect regiatration code. Please try again.',
  },
  RECORD_ALREADY_EXISTS_IN_REL: {
    message: 'Please use a different name as this one is already taken',
  },
  COULD_NOT_SAVE_DATA_IN_DB: {
    message: 'System could not save the data in database',
  },
  INVALID_DATA: {
    message: 'Invalid data'
  },
  EMAIL_NOT_FOUND: {
    message: 'Email not found'
  },
  NOT_ELIGIBLE: {
    message: 'You are currently not eligible for this reward.',
  },
  REWARD_ALREADY_CLAIMED: {
    message: 'You already have claimed this reward.',
  },
  PHONE_ALREADY_EXISTS: {
    message: 'This phone number is already associated with an account!',
  },
  LESSON_ALREADY_SUBMITTED: {
    message: 'You already have submitted this lesson.',
  },
  INVALID_FILE_TYPE: {
    message: 'Only .jpeg, .jpg, .png, and .svg files are allowed!',
  },
  INVALID_URL_TYPE: {
    message: 'Invalid url type',
  },
  QUESTION_ALREADY_SUBMITTED: {
    message: 'You already have submitted this question.',
  },
  QUESTIONID_MUST_BE_NULL: {
    message: 'Question Id must be null for resived lesson without questions',
  },
  INVALID_QUESTION: {
    message: 'Invalid question'
  },
  DEPENDENT_EXCEEDED: {
    message: 'Tag dependents exceeded from original value'
  },
  ANSWER_COUNT_EXCEEDED: {
    message: 'Tag answer count exceeded from original value'
  },
  NOTES_NOT_FOUND: {
    code: 404,
    message: 'Notes not found!',
  },
  WRONG_QUESTION_ID: {
    message: 'Wrong question id provided!',
  },
  NOTE_ALREADY_EXISTS: {
    message: 'A note already exist against this question!',
  },
  PERMISSION_NOT_FOUND: {
    message: 'Permission not found'
  },
  PERMISSION_NO_COLUMN_TOUPDATE: {
    message: 'No valid column to update'
  },
  PERMISSION_INVALID_INPUT: {
    message: 'Input is not valid'
  },
  ROUTE_NOT_FOUND: {
    message: 'Route not found'
  },
  REVIEW_QUESTION_NOT_FOUND: {
    message: 'Review question not found'
  },
  NO_REVIEW_QUESTION: {
    message: 'There are no review questions in the system for you at the moment. Please try some other day'
  },
  LESSON_ALREADY_COMPLETED: {
    message: 'You already have completed this lesson.',
  },
  REVIESED_LESSON_NOT_FOUND: {
    message: 'Revised lesson not found'
  },
  REDO_LEVEL_NOT_FOUND: {
    message: 'Redo level not found'
  },
  REVIESED_QUESTION_NOT_FOUND: {
    message: 'Question not found'
  },
  INSUFFICIENT_HEARTS: {
    message: 'Insufficient Hearts'
  },
  ROUTE_NOT_FOUND: 'Route not found',

  ROLE_NOT_FOUND: {
    message: 'Role not found'
  },
  ROLE_NO_COLUMN_TOUPDATE: {
    message: 'No valid column to update'
  },
  ROLE_INVALID_INPUT: {
    message: 'Input is not valid'
  },
  LEVEL_NOT_COMPLETED: {
    message: 'Level is not completed yet!'
  },
  REDIS_CONNECTION_ERROR: {
    message: 'Redis connection error!'
  },
  ERROR_SYNC: {
    message: 'Error in synchronization!'
  },
  CANT_ADD_MORE_NOTES_UPGRADE_SUBSCRIPTION: {
    message: "You're not allowed to add more notes, please upgrade your subscription to add more",
    code: 403
  },
  CANT_STAR_MORE_QUESTIONS_UPGRADE_SUBSCRIPTION: {
    message: "You're not allowed to star this question, please upgrade your subscription to star more",
    code: 403
  },
  MEMBERSHIP_ERROR: {
    message: 'Your cannot use this feature with your current subscription plan!'
  },
  SCHOOL_NAME_ALREADY_EXISTS: {
    message: "Same school already exists, can't add duplicate",
    code: 403
  },
  FIELD_NOT_ADDED: (field) => ({
    message: `You'vent added any ${field} yet, can't use this filter`,
    code: 403
  }),
  QUESTION_ALREADY_STARRED: {
    message: "You've already starred this question!",
  },
  SERVICE_UNAVAILABLE:{
    message: "Service unavailable, try again later",
    code: 503
  },
  ERROR_PROCESSING_IAP_NOTIFICATIONS:{
    message: 'Error processing notification',
    code: 500
  },
  FAILED_TO_DECODE_IAP_NOTIFICATIONS_PAYLOAD:{
    message: 'Failed to decode signed Payload',
    code: 403
  },
  EXAM_NOT_COMPLETED: {
    message: 'Exam is not completed yet!'
  },
  EXAM_QUESTION_NOT_FOUND: {
    message: 'Exam question not found'
  },
  CANNOT_USE_HINT: {
    message: 'Cannot use hint'
  },
  INVALID_PAGE:{
    message: "You've provided invalid page, no data for given page"
  },
  CANNOT_CREATE_EXAM: {
    message: 'There are no questions in your backlog!'
  },
  IOS_WEBHOOK_ERRORS: {
    USER_NOT_FOUND_BY_IOS_TRANS_ID: "Failed to fetch user by original transaction id",
    FAILED_TO_CREATE_USER_SUBSC: "Failed to create user subscription",
    FAILED_TO_CREATE_USER_PAYMENT: "Failed to create user payment",
    FAILED_TO_UPDATE_USER: "Failed to update user",
    SUBSCRIPTION_NOT_FOUND: "Subscription not found",
    FAILED_TO_CREATE_SUBS_HISTORY: "Failed to create subscription history",
    FAILED_TO_DELETE_SUBSCRIPTION: "Failed to delete old subscription",
    USER_SUBS_NOT_FOUND: 'User subscriptions not found',
    FAILED_TO_DEL_USER_SUBS: 'Failed to delete user subscription',
    FAILED_TO_UPDATE_USER_SUBS: 'Failed to update user subscription',
    FAILED_TO_RENEW_DOWNGRADED_SUBS: 'Failed to renew downgrade subscription as downgrade subsId and renew event subsId doesnot match'
  },
  EXAM_QUESTION_NOT_FOUND: {
    message: 'Exam question not found'
  },
  CANNOT_USE_HINT: {
    message: 'Cannot use hint'
  },
  INVALID_PAGE:{
    message: "You've provided invalid page, no data for given page"
  },
  CANNOT_CREATE_EXAM: {
    message: 'There are no questions in your backlog!'
  },
  IOS_WEBHOOK_ERRORS: {
    USER_NOT_FOUND_BY_IOS_TRANS_ID: "Failed to fetch user by original transaction id",
    FAILED_TO_CREATE_USER_SUBSC: "Failed to create user subscription",
    FAILED_TO_CREATE_USER_PAYMENT: "Failed to create user payment",
    FAILED_TO_UPDATE_USER: "Failed to update user",
    SUBSCRIPTION_NOT_FOUND: "Subscription not found",
    FAILED_TO_CREATE_SUBS_HISTORY: "Failed to create subscription history",
    FAILED_TO_DELETE_SUBSCRIPTION: "Failed to delete old subscription",
    USER_SUBS_NOT_FOUND: 'User subscriptions not found',
    FAILED_TO_DEL_USER_SUBS: 'Failed to delete user subscription',
    FAILED_TO_UPDATE_USER_SUBS: 'Failed to update user subscription',
    FAILED_TO_RENEW_DOWNGRADED_SUBS: 'Failed to renew downgrade subscription as downgrade subsId and renew event subsId doesnot match'
  },
  MEMBERSHIP_ERROR_EXAM_CREATE: {
    message: 'Your cannot create more exams with your current subscription plan!'
  },
  MEMBERSHIP_ERROR_EXAM_CREATE_QUESTION_COUNT: {
    message: 'Your cannot create more than 10 questions with your current subscription plan!'
  },
  REACHED_MAX_WRONG_OTP_ATTEMPTS: {
    message: "You've reached maximum wrong OTP code attempts. Please try again with a new OTP code",
  },
  WAIT_3_SECONDS_BEFORE_NEXT_REQUEST: {
    message: 'Please wait for 3 seconds and then try again.',
  },
  USER_NOT_AUTHORIZED: {
    message: "User is not authorized",
    code: 401
  },
  LACK_OF_PERMISSIONS: {
    message: "You do not have permission to access this resource",
    code: 403
  },
  INVALID_AUTHORIZATION_HEADER: {
    message: 'Authorization header is invalid',
    code: 401
  },
  AUTHORIZATION_HEADER_REQUIRED: {
    message: 'Authorization header is required',
    code: 401
  },
  SOAP_CLIENT_INITIALIZATION_ERROR: {
    message: 'Error initializing SOAP client',
  },
  FAILED_TO_VERIFY_AANA_MEMBERSHIP: {
    message: 'Failed to verify AANA membership',
  },
  FAILED_TO_SUBMIT_CE_CREDITS: {
    message: 'Failed to submit CE credits to AANA',
  },
  JWT_EXPIRED: {
    message: "jwt expired",
    code: 401
  },
  INVALID_CREDIT_SUBMISSION_DATA: {
    message: "Unable to process CE redemption.",
    code: 400
  },
  OFFER_CODE_INVALID: {
    message: "Code is invalid or has been expired!"
  },
  OFFER_CODE_ALREADY_AVAILED: {
    message: "Code has been already availed by you, can't use more than 1 time!"
  },
  OFFER_CODE_REACHED_LIMIT: {
    message: "Code has reached it's max redemptions, sorry you can't avail discount"
  },
  CANT_CHOOSE_THIS_ROLE:{
    message: "You don't have enough permissions to choose this role"
  },
  INVALID_ROLE_CHOSEN:{
    message: "You've chosen invalid role"
  },
  CE_REDEMPTION_EXPIRED: {
    message: "CE credit redemption period has expired."
  },
  CE_REDEMPTION_ALREADY_REDEEMED: {
    message: "CE credit has already been redeemed."
  },
  CE_SUBMISSION_ALREADY_SCHEDULED: {
    message: "CE submission is already scheduled."
  },
  CE_INSUFFICIENT_COINS: {
    message: "Insufficient CE coins."
  },
  AANA_STATUS_UNVERIFIRED: {
    message: "AANA status is unverified"
  },

  EVALUATION_FORM_ALREADY_COMPLETED: {
    message: "Evaluation form has already been completed."
  },

  INVALID_TOPIC_ID: {
    message: 'Invalid topic id provided!',
  },

  INVALID_DOMAIN_ID: {
    message: 'Invalid domain id provided!',
  },

  CERTIFICATE_NOT_AVAILABLE: {
    message: 'Certificate is not available to download!',
  },
  CANNOT_RETAKE_TIMED_EXAM:{
    message: "You cannot retake timed exam!"
  },
  CORS_ERROR: {
    message: 'CORS policy: Not allowed by CORS',
  },
  CE_SUBMISSION: {
    message: "CE submission failed"
  },
  INVALID_API_KEY: {
    message: 'Invalid API key',
    code: 400
  },
  INVALID_DATA_PROVIDED:{
    message: "Invalid data provided",
    code: 500
  },
  DATA_ARRAY_EMPTY_OR_INVALID_DATA:{
    message: "Data array is empty or invalid",
    code: 500
  }

};

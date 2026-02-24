require('dotenv').config();

module.exports = {
  CONSTANTS: {
    FORGET_EMAIL_SUBJECT: 'Password Reset Link',
    FORGET_EMAIL_BODY: `PLEASE use this link to reset your account password`,
    EMAIL_VERIFICATION_SUBJECT: `Please Verify Your Email`,
    FORGET_PASSWORD_SUBJECT: `Reset Your Password`,
    EMAIL_CONFIRMATION_CODE_EXPIRY_TIME_IN_SECONDS: 1800,
    INACTIVITY_NOTIFICATIONS_24H: 86400,
    USER_REFRESH_TOKEN_EXPIRY_IN_SECONDS: 300,
    FORGET_PASSWORD_CODE_EXPIRY_IN_SECONDS: 180,
    RESET_PASSWORD_ENDPOINT_EXPIRY_IN_SECONDS: 300,
    USER_EMAIL_OTP_ATTEMPTS: 'USER_EMAIL_OTP_ATTEMPTS',
    BLOCKED_USERS: 'BLOCKED_USERS',
    USER_REFRESH_TOKENS: 'USER_REFRESH_TOKENS',
    FORGET_PASSWORD_CODE_TRIES: 'FORGET_PASSWORD_CODE_TRIES',
    VERIFY_EMAIL_CODE_TRIES: 'VERIFY_EMAIL_CODE_TRIES',
    SAVE_USER_RESPONSE: 'SAVE_USER_RESPONSE',
    REFRESH_TOKEN_EXPIRY_DAYS: 15,
    BLOCK_USER_TEMPORARY_IN_SECONDS: 3600,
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
    ADMIN: 'admin',
    USER: 'user',
    UPLOAD_RESPONSE:
      'Please wait while the items are being uploaded. This might take a few minutes...',
    CATEGORY: 'category',
    TOPIC: 'topic',
    ACTIVE: 'active',
    INACIVE: 'inactive',
    MCQ: 'M.C.Q',
    QUESTION: 'question',
    LEVEL: 'level',
    LESSON: 'lesson',
    REVISED_LESSON: 'Revised Lesson',
    CRNA: 'crna',
    STUDENT: 'student',
    PROGRESS: 'progress',
    SUBMISSION_DAYS_LEFT:'submissionDaysLeft',
    CATEGORIES: 'categories',
    TOPICS: 'topics',
    DOMAINS: 'domains',
    LEVELS: 'levels',
    LESSONS: 'lessons',
    INPROGRESS: 'in-progress',
    STATUS: 'status',
    COMPLETED_DIRECT_DEPENDENTS: 'completed_direct_dependents',
    START: 'start',
    USER_RESPONSE_TIMESTAMPS: 'USER_RESPONSE_TIMESTAMPS',
    INACTIVITY_SMS_SENT: 'INACTIVITY_SMS_SENT',
    INACTIVITY_EMAIL_SENT: 'INACTIVITY_EMAIL_SENT',
    CACHE_REVIEW_LESSON: 'REVIEW_LESSON',
    CACHE_REVISED_LESSON: 'REVISED_LESSON',
    CACHE_LESSON: 'LESSON',
    CACHE_REDO_LEVEL: 'redo_level',
    CACHE_EXAM: 'EXAM',
    REVIEW_LESSON_COMPLETED: 'review_lesson_completed',
    REVIEW_LESSON_PROGRESS: 'review_lesson_progress',
    FREE_USER_EXAMS_LIMIT: 1,
    FREE_USER_NOTES_LIMIT: 10,
    FREE_USER_STARRED_LIMIT: 25,
    PAID: 'paid',
    SCHEDULED: 'scheduled',
    PENDING: 'pending',
    TRIALING: 'trialing',
    BILLING_GRACE_PERIOD: 'billing-grace-period',
    INSUFFICIENT_FUNDS: 'Your payment failed due to insufficient funds. Please add funds and retry.',
    EXPIRED_CARD: 'Your card has expired. Please update your payment details.',
    DO_NOT_HONOR: 'Your bank declined the transaction. Please contact your bank.',
    CARD_DECLINED: 'Your card was declined. Please check your card details or contact your bank.',
    USER_LEADERBOARD_RANKING: 'USER_LEADERBOARD_RANKING',
    FEEDBACK_LESSON:'feedback-lesson',
    HIERARCHY_TREE: 'hierarchyTree',
    FREE_TRIAL_ERROR: 'Error in free trial',
    SUCCESS:'success',
    FAILED: 'failed',
    EXPIRED: 'expired',
    NOT_APPLICABLE: "not_applicable",
    
    
    IOS: 'ios',
    ANDROID: 'android',
    WEB: 'web',
    LEADER_BOARD_STANDING_SURROUNDING_USERS: 10,
    IOS_WEBHOOK: {
      EVENT: {
        SUBSCRIBED: 'SUBSCRIBED',
        CONSUMPTION_REQUEST: 'CONSUMPTION_REQUEST',
        DID_CHANGE_RENEWAL_PREF: 'DID_CHANGE_RENEWAL_PREF',
        DID_CHANGE_RENEWAL_STATUS: 'DID_CHANGE_RENEWAL_STATUS',
        DID_RENEW: 'DID_RENEW',
        DID_FAIL_TO_RENEW: 'DID_FAIL_TO_RENEW',
        GRACE_PERIOD_EXPIRED: 'GRACE_PERIOD_EXPIRED',
        EXPIRED: 'EXPIRED',
        REFUND: 'REFUND',
        REVOKE: 'REVOKE',
        RENEWAL_EXTENDED: 'RENEWAL_EXTENDED',
        OFFER_REDEEMED: 'OFFER_REDEEMED',
        SUBTYPE: {
          INITIAL_BUY: 'INITIAL_BUY',
          RESUBSCRIBE: 'RESUBSCRIBE',
          DOWNGRADE: 'DOWNGRADE',
          UPGRADE: 'UPGRADE',
          CANCEL_PREFERENCE: 'CANCEL_PREFERENCE_CANCEL_DOWNGRADE',
          AUTO_RENEW_DISABLED: 'AUTO_RENEW_DISABLED',
          AUTO_RENEW_ENABLED: 'AUTO_RENEW_ENABLED',
          BILLING_RECOVERY: 'BILLING_RECOVERY',
          GRACE_PERIOD: 'GRACE_PERIOD',
          VOLUNTARY: 'VOLUNTARY',
          BILLING_RETRY: 'BILLING_RETRY',
          PRICE_INCREASE: 'PRICE_INCREASE',


        }
      },
      COMMON: {
        IOS_TRANSACTION_ID: "ios_transaction_id",
        IOS_SUBSC_ID: "ios_subs_id",
        IS_PREMIUM: 'is_premium',
        HEART: 'heart',
        SUBSCRIPTION_BUYING_PLATFORM: 'subscription_buying_platform',
        SUBSCRIPTION_ID: 'subscription_id',
        FREE_TRIAL_AVAILED: "free_trial_availed",
        TRIAL_START_DATE: "trial_start_date",
        TRIAL_END_DATE: "trial_end_date",
        FREE_TRIAL_STATUS: "free_trial_status",
        IOS_EVENT_DESC: ((event, subtype, amount, currency) => `PAYMENT CAPTURED IN EVENT : ${event} , SUBTYPE : ${subtype} FOR AMOUNT : ${amount} IN CURRENCY : ${currency}  `),
        GRACE_PERIOD: 'grace-period',
        EMPTY: '',
        IOS_WEBHOOK_EVENT_STARTED: ((eventType, subType) => `EVENT: ${eventType} WITH SUBTYPE: ${subType} STARTED`),
        IOS_WEBHOOK_EVENT_ENDED: ((eventType, subType) => `EVENT: ${eventType} WITH SUBTYPE: ${subType} ENDED`),
        IOS_WEBHOOK_EVENT_ERROR: ((eventType, subType, OrgTransId, error) => `FAILURE IN EVENT: ${eventType} WITH SUBTYPE: ${subType}, ORIGINAL TRANSACTION ID ${OrgTransId}, ERROR => : ${error}`),
        UNKNOWN_SUBTYPE: ((event, subtype) => `UNKNOWN SUBTYPE: ${subtype} FOR EVENT: ${event}`)
      },
      MESSAGE: {
        PAYMENT_CREATED: ((user, data) => `PAYMENT CREATED FOR USER: ${user}, data: ${JSON.stringify(data)}`),
        USER_SUBSC_CREATED: ((user, data) => `USER_SUBSCRIPTION CREATED FOR USER: ${user}, data: ${JSON.stringify(data)}`),
        USER_SELECTED: ((data) => `USER FOUND => ${JSON.stringify(data)}`),
        SUBS_SELECTED: ((data) => `SUBSCRIPTION FOUND => ${JSON.stringify(data)}`),
        USER_SUBS_SELECTED: ((data) => `USER SUBSCRIPTION FOUND => ${JSON.stringify(data)}`),
        USER_UPDATED: ((userId) => `User: ${userId} updated `) ,
        SUBSCRIPTION_HISTORY_CREATED: ((user, data) => `USER_SUBSCRIPTION_HISTORY CREATED FOR USER: ${user}, data: ${JSON.stringify(data)}`),
        SUBSCRIPTION_DELETED: ((data) => `subscription delete: ${JSON.stringify(data)}`),
        USER_SUBSCRIPTION_DELETED: ((data) => `user subscription deleted: ${JSON.stringify(data)}`),
        USER_SUBS_UPDATED: 'user subscription updated',
        UPDATE_USER_TRIAL_STATUS: ((userId, status) => `USERID: ${userId} TRIAL STATUS UPDATED TO: ${status}`),

      },
      IOS_STATUS: {
       STATUS: {
        1: 'active',
        2: 'expired',
        3: 'billing-retry-period',
        4: 'billing-grace-period',
        5: 'revoked'
       },
       IOS_AUTO_RENEW_STATUS: {
        1: true,
        0: false
      }
      },
      IOS_OFFER_DISCOUNT_TYPE: {
        FREE_TRIAL: "FREE_TRIAL",
        PAY_AS_YOU_GO: "PAY_AS_YOU_GO",
        PAY_UP_FRONT: "PAY_UP_FRONT"
      }
      
    },

    STREAK_HISTORY_RECORDS_GET_LIMIT: 30,
    DATE_RESPONSE_FORMAT: 'yyyy-MM-dd',
 

    STRIPE: "Stripe",
    
    SUBSCRIPTION_PAID: "SUBSCRIPTION_PAID",
    SUBSCRIPTION_RENEW: "SUBSCRIPTION_RENEW",
    SUBSCRIPTION_EXPIRED:"SUBSCRIPTION_EXPIRED",
    SUBSCRIPTION_GRACE_PERIOD_STARTED: "SUBSCRIPTION_GRACE_PERIOD_STARTED",
    SUBSCRIPTION_GRACE_PERIOD_ENDED: "SUBSCRIPTION_GRACE_PERIOD_ENDED",
    SUBSCRIPTION_GRACE_PERIOD_EXPIRATION: "SUBSCRIPTION_GRACE_PERIOD_EXPIRATION",

    EMAIL_NOTIFICATIONS: {
      SUBSCRIPTION_PAID: {
        BODY: (user, data) => {
          const planMap = { month: "monthly", week: "weekly", year: "yearly" };
          const planTitle = planMap[data?.plan_title?.toLowerCase()] || data?.plan_title;
    
          return `Hi ${user?.first_name} ${user?.last_name}, Your ${planTitle} subscription ${data?.sub_title} is active for $${Number(data?.price).toFixed(2)}`;
        },
        SUBJECT: "Your Premium Journey Begins!",
      },
      SUBSCRIPTION_RENEW: {
        BODY: (user) =>
          `Hi ${user?.first_name} ${user?.last_name}, Your subscription plan has been successfully auto-renewed, and your premium benefits continue without interruption. Letâ€™s keep progressing on your learning journey!`,
        SUBJECT: "Renewal of Premium Package",
      },
      SUBSCRIPTION_EXPIRED: {
        BODY: (user, data) => {
          const planMap = { month: "monthly", week: "weekly", year: "yearly" };
          const planTitle = planMap[data?.plan_title?.toLowerCase()] || data?.plan_title;
    
          return `Your ${planTitle} subscription ${data?.sub_title} has expired.`;
        },
        SUBJECT: "Subscription Expired",
      },
      SUBSCRIPTION_GRACE_PERIOD_STARTED: {
        BODY: (user, data) => {
          const planMap = { month: "monthly", week: "weekly", year: "yearly" };
          const planTitle = planMap[data?.plan_title?.toLowerCase()] || data?.plan_title;
    
          return `Hi ${user?.first_name} ${user?.last_name}, Your grace period for the ${planTitle} subscription ${data?.sub_title} has started. You have 16 days remaining to update your payment details and restore your package. You can reactivate your premium benefits within this time. Please make the necessary updates to continue enjoying your premium features.`;
        },
        SUBJECT: "Payment Issue: Subscription Renewal",
      },
      SUBSCRIPTION_GRACE_PERIOD_ENDED: {
        BODY: (user) =>
          `Hi ${user?.first_name} ${user?.last_name},\n\nYour grace period for premium access has ended.`,
        SUBJECT: "Grace Period Ended",
      },
      SUBSCRIPTION_GRACE_PERIOD_EXPIRATION: {
        BODY: (user) =>
          `Hi ${user?.first_name} ${user?.last_name},\n\nYour grace period for premium access is almost over! To avoid interruption in your exclusive benefits, renew your subscription today. Without renewal, youâ€™ll lose:\n\n- Unlimited hearts to keep learning.\n- Access to the Exam Builder for smarter preparation.\n- The ability to star and make notes on questions.\n\nStay ahead in your learning journey and secure your subscription now!`,
        SUBJECT: "Your Premium Benefits Are About to Expire!",
      },
    },
    NEW_YEARLY_PRICE: '149.99',
    CURRENCY_SYMBOL_US: '$',
    FREE_PRICE: '0.00',
    DEFAULT_PREMIUM_USER_REGEX: /@udmercy\.(edu|com)$/,
    USER_WRONG_EMAIL_OTP_ATTEMPTS: 'USER_WRONG_EMAIL_OTP_ATTEMPTS',
    WRONG_OTP_ATTEMPTS_ALLOWED: 3,
    ROLE_USER: "user",
    ROLE_ADMIN: "admin",
    ROLE_SRNA: "srna",
    ROLE_CRNA: "crna",
    FREE_SUBSCRIPTION: 'free',
    SUCCESS_COINS: 'succeeded',
    ROLE_CRNA_ID: 3,
    CURRENCY: "USD",
    EXAM_IN_PROGRESS: 'in progress',
    EXAM_COMPLETED: 'completed',
    EXAM_SYSTEM_CLOSED: 'system closed',
    SUBSCRIPTION_TYPE:{
      FEE: "Free",
      OLLI_SUPER: "Olli Super",
      OLLI_SUPER_SAVER: "Olli Super Saver",
      OLLI_SUPER_TEST: "ollivate test monthly",
      OLLI_SUPER_SAVER_TEST: "ollivate test yearly"
    },
    OFFER_CODE_TYPE:{
      PROMOTIONAL: "promotional",
      REDEEM: "redeem"
    },
    IN_APP_PURCHASE_PLATFORMS:{
      IOS: 'ios',
      ANDROID: 'android',
      STRIPE: 'stripe'
    },
    DISCOUNT_PRICE:  10,
    FREE_CE_COIN: 1,
    FREE_HEARTS: 10,
    REDEEM_TYPE:{
      REDEEMED: "redeemed",
      PENDING: "pending"
    },
    AANA_STATUSES:{
      SUCCESS: "success",
      FAILED: "failed",
      PENDING: 'pending'
    },
    AANA_USER_STATUSES:{
      VERIFIED: "verified",
      UNVERIFIED: "unverified",
    },
    AANA_EVALUATION_FORM_STATUS: 'aana_evaluation_form_status',
    SRNA: 'srna',
    CRNA: 'crna',
    FEEDBACK_TOPIC_QUESTIONS: 12,
    PRE_EXAM_TYPE:{
      NCE: "NCE",
      SEE: "SEE",
    },
    QUESTS:{
      FLAWLESS_VICTORY: 'Flawless Victory',
      CE_SUBMISSION:'CE Submission'
    },
    CRNA_USER_QUESTION_BACKLOG:"crna_user_questions_backlog",
    IMAGES_TYPE:{
      ICON: 'icon',
      HINT_URL: 'hintUrl',
      RATIONALE_URL: 'rationaleUrl'
    },
    FREE_TRIAL_ERROR: {
      CODE: 6001,
      USER_IS_ALREADY_PREMIUM: 'User is already premium',
      FREE_TRIAL_ALREADY_AVAILED: 'Free trial is already availed',
      FREE_TRIAL_EXPIRED: 'Free trial is expired',
      ERROR_IN_FREE_TRIAL: 'Error in free trial',
      FREE_TRIAL_IS_ALREADY_ACTIVE: 'Free trial is already active',
      HEARTS_BALANCE_IS_NOT_ZERO: 'Your hearts balance is not 0'
      
    },
    REVIEW_SPACED_REPETITION_LIMIT: 10,
    VALID_PLATFORMS : ['web', 'android', 'ios'],
    REDO_PROGRESS: 'redo_progress',
    AANA_CERTIFICATES_S3_FOLDER_PATH: 'crna/aana certificates',
    CRNA_TAG_CREATION_CONTEXT:{
      DUPLICATE: 'duplicate',
      EVALUATION_FORM: 'evaluation-form'
    }
  },
};
const bcrypt = require('bcrypt');
require('dotenv').config();
const jwt = require('jsonwebtoken');
const passCom = require('joi-password-complexity');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { EmailService } = require('../utils/email');
const {
  UserDal,
  UserTokensDal,
  UserQuestDal,
  RewardDal,
  TransactionDal,
  StageValueDal,
  RoleDal,
  CrnaTagDal,
} = require('../dal/index');
const RedisCache = require('../utils/cache');
const CONST_VARS = require('../constant/constant');
const EmailTemplate = require('../utils/emailTemplate');
const { generateRandomCode } = require('../utils/randomNumberGeneration');
const { generateTokens } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const { UserTagDal } = require('../dal/userTag');
const { logger } = require('../utils/logger');
const moment = require('moment-timezone');
const { v4: uuidv4 } = require('uuid');
const {
  resetUserSubscriptionForUDMercyUsers,
} = require('../utils/resetDefaultUserSubscription');
const { getUserPermissions, getUserRole } = require('../utils/authorization');
const errorMessages = require('../constant/error-messages');
const { getRemainingDays } = require('../utils/evaluationForm');
const { createPagination } = require('../utils/common');
const SECONDS_IN_DAY = 86400;

class UserService {
  static async register(params) {
    const existingProfile = await UserDal.getByIndex('email', params.email);
    // if (params.registration_code !== process.env.REGISTRATION_CODE) {
    //   throw new CustomError(ERROR_CODES.INVALID_REGISTRATION_CODE);
    // }
    if (existingProfile) {
      throw new CustomError(ERROR_CODES.USER_ALREADY_EXISTS);
    }
    const existingPhone = await UserDal.getByIndex('phone', params.phone);
    if (existingPhone) {
      throw new CustomError(ERROR_CODES.PHONE_ALREADY_EXISTS);
    }
    const verificationCode = generateRandomCode();
    const verificationExpiry = new Date(
      Date.now() +
        CONSTANTS.EMAIL_CONFIRMATION_CODE_EXPIRY_TIME_IN_SECONDS * 1000,
    ).getTime();
    const { title: roleTitle } = await getUserRole(params.role_id);

    if(roleTitle === CONSTANTS.ROLE_ADMIN){
      throw new CustomError(errorMessages.CANT_CHOOSE_THIS_ROLE)
    }

    const user = await UserDal.create({
      first_name: params.first_name,
      last_name: params.last_name,
      display_name: params.display_name,
      email: params.email,
      password: bcrypt.hashSync(params.password, bcrypt.genSaltSync(10)),
      xp_achieved: 0,
      position: 'initial',
      last_active_time: new Date(Date.now()).getTime(),
      streak_days: 0,
      email_verification_otp: verificationCode,
      email_verification_otp_expiry: verificationExpiry,
      email_verified: false,
      forget_password_otp: null,
      forget_password_otp_expiry: null,
      forget_password_otp_verified: false,
      email_notifications: true,
      sms_notifications: true,
      reset_password_expiry: null,
      onboarding_status: 'in-progress',
      onboarding_stage: 0,
      terms_and_conditions_accepted: params.terms_and_conditions_accepted,
      is_active: true,
      role_id: params.role_id,
      created_by: null,
      updated_by: null,
      phone: params.phone,
      last_lesson_completed_at: null,
      is_streak_notification_sent: false,
      timezone: params.timezone,
      subscription_id: 1,
      tutorial_tour_completed: params.tutorial_tour_completed ?? false,
      heart: roleTitle == CONSTANTS.ROLE_SRNA ? CONSTANTS.FREE_HEARTS : 0,
      uuid: uuidv4(),
      ce_coins: roleTitle == CONSTANTS.ROLE_SRNA ?  0 : CONSTANTS.FREE_CE_COIN
    });

    RedisCache.set(CONSTANTS.USER_EMAIL_OTP_ATTEMPTS, user.id, 1);
    UserService.sendEmailVerificationCode({
      email: params.email,
      verificationCode,
    });
    const { accessToken, refreshToken } = generateTokens({
      id: user.id,
      email: user.email,
      role: user.role,
    });
    await UserTokensDal.create({
      user_id: user.id,
      token: accessToken,
    });
    RedisCache.setWithExpiry(
      CONSTANTS.USER_REFRESH_TOKENS,
      `${user.id}${Date.now()}`,
      refreshToken,
      CONSTANTS.REFRESH_TOKEN_EXPIRY_DAYS * SECONDS_IN_DAY,
    );
    if (CONSTANTS.DEFAULT_PREMIUM_USER_REGEX.test(user.email)) {
      logger.info(`Run seeder here for this user to create subscription`);
      await resetUserSubscriptionForUDMercyUsers(user.id);
    }
    return {
      accessToken,
      refreshToken,
      verificationExpiry,
      userId: user.id,
      timezone: user.timezone,
      userUUID: user.uuid
    };
  }

  static async login(params) {
    const profile = await UserDal.getByIndex('email', params.email);
    if (!profile) {
      throw new CustomError(ERROR_CODES.INVALID_EMAIL_PASSWORD);
    }

    const adminRole = await RoleDal.getByIndex('title', CONSTANTS.ROLE_ADMIN)
    if (profile.role_id == adminRole.id) {
      throw new CustomError(ERROR_CODES.UNAUTHENTICATED);
    }
    const emailNotVerified = await UserService.processLoginValidations(
      params,
      profile,
    );
    if (emailNotVerified) {
      return { isEmailVerified: false };
    }
    const { accessToken, refreshToken } = generateTokens({
      id: profile.id,
      email: profile.email,
      role_id: profile.role_id,
    });
    await UserTokensDal.create({
      user_id: profile.id,
      token: accessToken,
    });
    RedisCache.setWithExpiry(
      CONSTANTS.USER_REFRESH_TOKENS,
      `${profile.id}${Date.now()}`,
      refreshToken,
      CONSTANTS.REFRESH_TOKEN_EXPIRY_DAYS * SECONDS_IN_DAY,
    );
    const userTagsData = await UserTagDal.getAllByIndex('user_id', profile.id);
    const topicId = [];
    const domainId = [];
    const categoryId = [];
    userTagsData.forEach((data) => {
      if (data.tag_type === 'domain') domainId.push(data.tag_id);
      else if (data.tag_type === 'category') categoryId.push(data.tag_id);
      else if (data.tag_type === 'topic') topicId.push(data.tag_id);
    });

    const role = await RoleDal.getByIndex('id', profile.role_id);
    return {
      isEmailVerified: true,
      accessToken,
      refreshToken,
      onboardingStatus: profile.onboarding_status,
      onboardingStage: profile.onboarding_stage,
      heart: profile.heart,
      isPremium: profile.is_premium,
      domainId,
      categoryId,
      topicId,
      userId: profile.id,
      userRole: role?.title,
      userUUID: profile?.uuid,
    };
  }

  static async adminLogin(params) {
    const profile = await UserDal.getByIndex('email', params.email);
    if (!profile) {
      throw new CustomError(ERROR_CODES.INVALID_EMAIL_PASSWORD);
    }
    const { title: roleTitle } = await getUserRole(profile.role_id)
    if (roleTitle !== CONSTANTS.ADMIN) {
      throw new CustomError(ERROR_CODES.UNAUTHENTICATED);
    }
    await UserService.processLoginValidations(params, profile);
    const { accessToken, refreshToken } = generateTokens({
      id: profile.id,
      email: profile.email,
      role: profile.role,
    });
    await UserTokensDal.create({
      user_id: profile.id,
      token: accessToken,
    });
    RedisCache.setWithExpiry(
      CONSTANTS.USER_REFRESH_TOKENS,
      profile.id,
      refreshToken,
      CONSTANTS.REFRESH_TOKEN_EXPIRY_DAYS * SECONDS_IN_DAY,
    );
    return {
      name: profile.display_name,
      accessToken,
      refreshToken,
      userId: profile.id,
    };
  }

  static async processLoginValidations(params, profile) {
    if (!(await bcrypt.compare(params.password, profile.password))) {
      throw new CustomError(ERROR_CODES.INVALID_EMAIL_PASSWORD);
    }
    if (!profile.email_verified) {
      const blockedUser = await RedisCache.get(
        CONSTANTS.BLOCKED_USERS,
        profile.id,
      );
      if (blockedUser) {
        throw new CustomError(ERROR_CODES.BLOCK_USER);
      }
      // await UserService.validateAttempts(profile);
      RedisCache.incrementWithOriginalExpiry(
        CONSTANTS.USER_EMAIL_OTP_ATTEMPTS,
        profile.id,
      );
      const { verificationCode, verificationExpiry } =
        await UserService.handleUserOtpUpdation(profile);
      UserService.sendEmailVerificationCode({
        email: profile.email,
        verificationCode,
      });
      return { verificationExpiry };
    }
    // if (!profile.is_active) {
    //   throw new CustomError(ERROR_CODES.ACCOUNT_DEACTIVATED);
    // }
    // const isBlocked = await RedisCache.get(CONSTANTS.BLOCKED_USERS, profile.id);
    // if (isBlocked) {
    //   throw new CustomError(ERROR_CODES.BLOCK_USER);
    // }
  }

  static async #handleWrongOTPCodeAttempt(user, email){
    const attempts = await RedisCache.get(
      CONSTANTS.USER_WRONG_EMAIL_OTP_ATTEMPTS,
      user.id
    );
    
    if(attempts) RedisCache.incrementWithOriginalExpiry(CONSTANTS.USER_WRONG_EMAIL_OTP_ATTEMPTS, user.id)
    else RedisCache.set(CONSTANTS.USER_WRONG_EMAIL_OTP_ATTEMPTS, user.id, 1);

    if(Number(attempts) + 1 >= CONSTANTS.WRONG_OTP_ATTEMPTS_ALLOWED){
      RedisCache.setWithExpiry(
        CONSTANTS.VERIFY_EMAIL_CODE_TRIES,
        email,
        true,
        10,
      );
    }

    throw new CustomError(ERROR_CODES.AUTH_CODE_INVALID);
  }

  static async verifyEmail(params) {
    logger.info(`API VERIFY EMAIL ADDRESS`);
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code}`,
    );
    const duplicateCheck = await RedisCache.get(
      CONSTANTS.VERIFY_EMAIL_CODE_TRIES,
      params.email,
    );
    if (duplicateCheck != null) {
      const user = await UserDal.getByIndex('email', params.email);
      await RedisCache.del(CONSTANTS.USER_WRONG_EMAIL_OTP_ATTEMPTS, user.id);
      throw new CustomError(ERROR_CODES.BRUTE_FORCE_PREVENTION);
    }
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code} BRUTE FORCE CHECK PASSED`,
    );
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code} BRUTE FORCE ENTRY ADDED`,
    );
    const user = await UserDal.getByIndex('email', params.email);
    if (!user) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code} USER FETCHED: email: ${user.email}`,
    );
    if (user.email_verified === true) {
      throw new CustomError(ERROR_CODES.ALREADY_VERIFIED_EMAIL);
    }
    const blockedUser = await RedisCache.get(CONSTANTS.BLOCKED_USERS, user.id);
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code} BLOACKED USER FETCHED: ${blockedUser}`,
    );
    if (blockedUser) {
      throw new CustomError(ERROR_CODES.BLOCK_USER);
    }
    const otpExpiryTime = user.email_verification_otp_expiry;
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code} OTP EXPIRY TIME: ${otpExpiryTime}`,
    );
    const currentTime = new Date(Date.now()).getTime();
    if (currentTime > otpExpiryTime) {
      throw new CustomError(ERROR_CODES.RESEND_CODE);
    }
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code} COMPARING CODE WITH SAVED CODE ${user.email_verification_otp}`,
    );
    if (user.email_verification_otp !== params.code) return this.#handleWrongOTPCodeAttempt(user, params.email);
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code} DELETING ATTEMPTS FROM CACHE`,
    );
    await RedisCache.del(CONSTANTS.USER_EMAIL_OTP_ATTEMPTS, user.id);
    await RedisCache.del(CONSTANTS.USER_WRONG_EMAIL_OTP_ATTEMPTS, user.id);
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code} UPDATING THE USER IN DATABASE`,
    );
    await UserDal.updateById(user.id, [
      {
        column: 'email_verified',
        value: true,
      },
      {
        column: 'onboarding_stage',
        value: 1,
      },
    ]);
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code} GENERATING TOKENS`,
    );
    const { accessToken, refreshToken } = generateTokens({
      id: user.id,
      email: user.email,
      role: user.role,
    });
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code} CREATING TOKENS ENTRY`,
    );
    await UserTokensDal.create({
      user_id: user.id,
      token: accessToken,
    });
    logger.info(
      `API VERIFY EMAIL ADDRESS email: ${params.email} , code: ${params.code} SUCCESS`,
    );
    const role = await RoleDal.getByIndex('id', user.role_id);
    const permissions = await getUserPermissions(user?.id)
    return { accessToken, refreshToken, userUUID: user?.uuid, userRole: role?.title, permissions };
  }

  static async resendCode(params) {
    const user = await UserDal.getByIndex('email', params.email);
    if (!user) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    if (user.email_verified === true) {
      throw new CustomError(ERROR_CODES.ALREADY_VERIFIED_EMAIL);
    }
    const blockedUser = await RedisCache.get(CONSTANTS.BLOCKED_USERS, user.id);
    if (blockedUser) {
      throw new CustomError(ERROR_CODES.BLOCK_USER);
    }
    const currentTime = new Date(Date.now()).getTime();
    if (currentTime < user.email_verification_otp_expiry) {
      throw new CustomError(ERROR_CODES.CANNOT_RESEND_CODE);
    }
    await UserService.validateAttempts(user);
    RedisCache.incrementWithOriginalExpiry(
      CONSTANTS.USER_EMAIL_OTP_ATTEMPTS,
      user.id,
    );
    await RedisCache.del(CONSTANTS.USER_WRONG_EMAIL_OTP_ATTEMPTS, user.id);
    const { verificationCode, verificationExpiry } =
      await UserService.handleUserOtpUpdation(user);
    UserService.sendEmailVerificationCode({
      email: params.email,
      verificationCode,
    });
    return { verificationExpiry };
  }

  static async logout(params) {
    const profile = await UserDal.getByIndex('email', params.user.email);
    if (!profile) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    const _token = await UserTokensDal.getByIndex('token', params.token);
    if (!_token) return true;
    await UserTokensDal.deleteByIndex('id', _token.id);
    return true;
  }

  static async getProfile(params) {
    const response = await UserDal.getByIndex('id', params.id);
    if (!response) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return {
      id: response.id,
      first_name: response.first_name,
      last_name: response.last_name,
      display_name: response.display_name,
      email: response.email,
      email_notifications: response.email_notifications,
      tutorial_tour_completed: response.tutorial_tour_completed,
      graduation_year: response.graduation_year,
      state: response.state,
      school_id: response.school_id,
      phone: response.phone
    };
  }

  static async updateProfile(params) {
    const profile = await UserDal.getByIndex('id', params.loggedUser.id);
    if (!profile) {
      throw new CustomError(ERROR_CODES.INVALID_PASSWORD);
    }

    delete params['loggedUser'];
    await UserDal.updateById(
      profile.id,
      Object.entries(params).map(([key, value]) => ({
        column: key,
        value,
      })),
    );

    return true;
  }

  static async updatePassword(params) {
    const profile = await UserDal.getByIndex('id', params.loggedUser.id);
    if (!profile) {
      throw new CustomError(ERROR_CODES.INVALID_PASSWORD);
    }
    if (!(await bcrypt.compare(params.password, profile.password))) {
      throw new CustomError(ERROR_CODES.INVALID_PASSWORD);
    }
    if (params.password === params.newPassword) {
      throw new CustomError(ERROR_CODES.CANNOT_USE_OLD_PASSWORD);
    }
    await UserDal.updateById(profile.id, [
      {
        column: 'password',
        value: bcrypt.hashSync(params.newPassword, bcrypt.genSaltSync(10)),
      },
    ]);
    return true;
  }

  static async forgetPassword(params) {
    const profile = await UserDal.getByIndex('email', params.email);
    if (!profile) {
      throw new CustomError(ERROR_CODES.EMAIL_NOT_FOUND);
    }
    if (!profile.email_verified) {
      throw new CustomError(ERROR_CODES.VERIFY_EMAIL);
    }
    const isBlocked = await RedisCache.get(CONSTANTS.BLOCKED_USERS, profile.id);
    if (isBlocked) {
      throw new CustomError(ERROR_CODES.BLOCK_USER);
    }

    let counter = 0;
    const currentCounter = await RedisCache.get(
      CONSTANTS.FORGET_PASSWORD_CODE_TRIES,
      profile.id,
    );
    if (currentCounter) counter = currentCounter;
    if (currentCounter >= 3) {
      RedisCache.setWithExpiry(
        CONSTANTS.BLOCKED_USERS,
        profile.id,
        true,
        CONSTANTS.BLOCK_USER_TEMPORARY_IN_SECONDS,
      );
      await RedisCache.del(CONSTANTS.FORGET_PASSWORD_CODE_TRIES, profile.id);
      await UserTokensDal.deleteByIndex('user_id', profile.id);
      throw new CustomError(ERROR_CODES.USER_IS_BLOCKED);
    }
    const code = generateRandomCode();
    const currentTime = new Date(Date.now()).getTime();
    const oneSecond = 1000;
    const expiryTime =
      CONSTANTS.FORGET_PASSWORD_CODE_EXPIRY_IN_SECONDS * oneSecond;
    const codeExpiryTime = currentTime + expiryTime;
    await UserDal.updateById(profile.id, [
      {
        column: 'forget_password_otp',
        value: code,
      },
      {
        column: 'forget_password_otp_expiry',
        value: codeExpiryTime,
      },
    ]);
    counter = counter + 1;
    RedisCache.set(CONSTANTS.FORGET_PASSWORD_CODE_TRIES, profile.id, counter);
    UserService.sendForgetPasswordCode({
      email: params.email,
      verificationCode: code,
    });
    return true;
  }

  static async verifyForgetPasswordCode(params) {
    const profile = await UserDal.getByIndex('email', params.email);
    if (!profile) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    const isBlocked = await RedisCache.get(CONSTANTS.BLOCKED_USERS, profile.id);
    if (isBlocked) {
      throw new CustomError(ERROR_CODES.USER_IS_BLOCKED);
    }
    if (profile.forget_password_otp !== params.code) {
      throw new CustomError(ERROR_CODES.WRONG_CODE);
    }
    const currentTime = new Date(Date.now()).getTime();
    if (profile.forget_password_otp_expiry < currentTime) {
      throw new CustomError(ERROR_CODES.CODE_EXPIRED);
    }
    const resetPassExpiry =
      currentTime + CONSTANTS.RESET_PASSWORD_ENDPOINT_EXPIRY_IN_SECONDS * 1000;
    await UserDal.updateById(profile.id, [
      {
        column: 'forget_password_otp',
        value: null,
      },
      {
        column: 'forget_password_otp_expiry',
        value: null,
      },
      {
        column: 'forget_password_otp_verified',
        value: true,
      },
      {
        column: 'reset_password_expiry',
        value: resetPassExpiry,
      },
    ]);
    RedisCache.del(CONSTANTS.FORGET_PASSWORD_CODE_TRIES, profile.id);
    return true;
  }

  static async resetPassword(params) {
    const profile = await UserDal.getByIndex('email', params.email);
    if (!profile) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    const currentTime = new Date(Date.now()).getTime();
    if (!profile.reset_password_expiry) {
      throw new CustomError(ERROR_CODES.CANNOT_RESET);
    }
    if (profile.reset_password_expiry < currentTime) {
      throw new CustomError(ERROR_CODES.RESET_PASS_LINK_EXPIRED);
    }
    await UserDal.updateById(profile.id, [
      {
        column: 'password',
        value: bcrypt.hashSync(params.password, bcrypt.genSaltSync(10)),
      },
      {
        column: 'reset_password_expiry',
        value: null,
      },
    ]);
    return true;
  }

  static async refreshToken(params) {
    const refreshToken = params.refresh_token;
    if (!refreshToken) throw new CustomError(ERROR_CODES.AUTH_TOKEN_INVALID);
    const result = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET,
      async (err, user) => {
        if (err) throw new CustomError(ERROR_CODES.AUTH_TOKEN_EXPIRED);
        const refreshTokenCheck = await RedisCache.getListWithModuleStart(
          CONSTANTS.USER_REFRESH_TOKENS + user.id,
        );

        if (!refreshTokenCheck.includes(refreshToken))
          throw new CustomError(ERROR_CODES.AUTH_TOKEN_EXPIRED);
        const { accessToken, refreshToken: newRefreshToken } = generateTokens({
          id: user.id,
          email: user.email,
          role: user.role,
        });
        RedisCache.setWithExpiry(
          CONSTANTS.USER_REFRESH_TOKENS,
          `${user.id}${Date.now()}`,
          newRefreshToken,
          CONSTANTS.REFRESH_TOKEN_EXPIRY_DAYS * SECONDS_IN_DAY,
        );
        await UserTokensDal.create({
          user_id: user.id,
          token: accessToken,
        });
        return { accessToken, refreshToken: newRefreshToken };
      },
    );
    return result;
  }

  static async validateAttempts(user) {
    const maxFailedAttempts = 4;
    const attempts = await RedisCache.get(
      CONSTANTS.USER_EMAIL_OTP_ATTEMPTS,
      user.id,
    );
    if (attempts >= maxFailedAttempts) {
      RedisCache.setWithExpiry(
        CONSTANTS.BLOCKED_USERS,
        user.id,
        true,
        CONSTANTS.BLOCK_USER_TEMPORARY_IN_SECONDS,
      );
      throw new CustomError(ERROR_CODES.USER_IS_BLOCKED);
    }
  }

  static async handleUserOtpUpdation(user) {
    const verificationCode = generateRandomCode();
    const verificationExpiry = new Date(
      Date.now() +
        CONSTANTS.EMAIL_CONFIRMATION_CODE_EXPIRY_TIME_IN_SECONDS * 1000,
    ).getTime();
    await UserDal.updateById(user.id, [
      {
        column: 'email_verification_otp_expiry',
        value: verificationExpiry,
      },
      {
        column: 'email_verification_otp',
        value: verificationCode,
      },
    ]);
    return { verificationCode, verificationExpiry };
  }

  static sendEmailVerificationCode(params) {
    EmailService.sendEmail({
      email: params.email,
      subject: CONST_VARS.CONSTANTS.EMAIL_VERIFICATION_SUBJECT,
      html: EmailTemplate.verificationEmailTemplate(params.verificationCode),
    });
  }

  static sendForgetPasswordCode(params) {
    EmailService.sendEmail({
      email: params.email,
      subject: CONST_VARS.CONSTANTS.FORGET_PASSWORD_SUBJECT,
      html: EmailTemplate.forgetPasswordEmailTemplate(params.verificationCode),
    });
  }

  static async listFilterDropDownData() {
    const status = [CONSTANTS.ACTIVE, CONSTANTS.INACIVE];
    const creationTimeRange = await UserDal.getFirstAndLastEntry();
    const userType = [CONSTANTS.ADMIN, CONSTANTS.STUDENT];
    const users = await UserDal.listUserNames();
    return {
      consoleManagementType: CONSTANTS.USER,
      status,
      creationTimeRange,
      userType,
      users,
    };
  }

  static async listConsoleUsers(params) {
    const query = UserDal.generateUserListingQuery(params);
    const result = await UserDal.fetchByQuery(query);
    return result;
  }

  static async updateUser(params, loggedUser) {
    const user = await UserDal.getByIndex('id', params.userId);
    if (!user) {
      throw new CustomError(ERROR_CODES.USER_NOT_FOUND);
    }

    const userUpdates = [];
    UserService.handleUserUpdation(params, userUpdates);
    if (userUpdates.length > 0) {
      userUpdates.push({
        column: 'updated_by',
        value: loggedUser.id,
      });
      await UserDal.updateById(params.userId, userUpdates);
    }
    return true;
  }

  static handleUserUpdation(params, userUpdates) {
    if (params.displayName !== undefined && params.displayName !== null) {
      userUpdates.push({
        column: 'display_name',
        value: params.displayName,
      });
    }
    if (params.isActive !== undefined && params.isActive !== null) {
      userUpdates.push({
        column: 'is_active',
        value: params.isActive,
      });
    }
    if (params.role !== undefined && params.role !== null) {
      userUpdates.push({
        column: 'role',
        value: params.role,
      });
    }
    if (params.firstName !== undefined && params.firstName !== null) {
      userUpdates.push({
        column: 'first_name',
        value: params.firstName,
      });
    }
    if (params.lastName !== undefined && params.lastName !== null) {
      userUpdates.push({
        column: 'last_name',
        value: params.lastName,
      });
    }
  }

  static async activeQuests(params) {
    let activeQuests = await UserQuestDal.getActiveQuestsByUserId({
      userId: params.user.id,
    });
    if (!activeQuests) {
      return [];
    }
    let response = [];
    const currentTime = new Date(Date.now()).getTime();
    await Promise.all(
      activeQuests.map(async (quest) => {
        if ((quest.is_complete === false || quest.progress < 100)) {
          if (quest.reward_claimed === true) {
            await UserQuestDal.updateById(quest.id, [
              { column: 'reward_claimed', value: false },
            ]);
          }
        }
        else return;
      }),
    );
    activeQuests = await UserQuestDal.getActiveQuestsByUserId({
      userId: params.user.id,
    });
    await Promise.all(
      activeQuests.map(async (quest) => {
        if (quest.expires_on > currentTime) {
          quest.assigned_on = this.convertTimeToLocal({
            time: quest.assigned_on,
            timezone: params.user.timezone,
          });
          quest.expires_on = this.convertTimeToLocal({
            time: quest.expires_on,
            timezone: params.user.timezone,
          });
          quest.timezone = params.user.timezone;
          response.push(quest);
        }
        else return;
      }),
    );
    await Promise.all(
      response.map(async (userQuest) => {
        let stageValues = await StageValueDal.getAllByIndex(
          'stage_id',
          userQuest.stage_id,
        );
        userQuest.total = stageValues.reduce(
          (product, obj) => product * obj.value,
          1,
        );
        return userQuest;
      }),
    );
    return response;
  }

  static convertTimeToLocal(params) {
    return moment
      .tz(params.time * 1, 'UTC')
      .tz(params.timezone)
      .format('YYYY-MM-DD HH:mm:ss');
  }

  static async assignRewards(params) {
    const reward = await RewardDal.getRewardsToAssign(params);
    if (!reward) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    const userQuest =
      await UserQuestDal.getActiveQuestByQuestIdAndStageId(params);
    if (!userQuest) {
      throw new CustomError(ERROR_CODES.NOT_ELIGIBLE);
    }
    if (userQuest.reward_claimed)
      throw new CustomError(ERROR_CODES.REWARD_ALREADY_CLAIMED);

    await TransactionDal.assignRewards({
      rewardId: reward.reward_id,
      userId: params.userId,
      rewardValue: reward.reward_value,
      stageId: params.stageId,
      questId: params.questId,
    });
    return true;
  }

  static async deleteUser(params) {
    const userId = params.id;
    const user = await UserDal.getByIndex('id', userId);
    if (!user) throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);

    return UserDal.deleteById(userId);
  }

  static async updateAanaDetails(user_id, status, aanaId, aanaName) {
    return UserDal.updateById(user_id, [
      { column: 'aana_status', value: status },
      { column: 'aana_id', value: aanaId },
      { column: 'aana_name', value: aanaName },
    ]);
  }

  static async crnaCalculateProgressRecursive(
    tag,
    userId,
    allTagsMap,
    parentChildMap,
    lessonMap,
    visitedTags = new Set(),
    feedbackTopic = undefined
  ) {

    // console.log('****** feedback *******' + tag.type + ' ' + tag.title)
    // console.log(feedbackTopic)
    if (visitedTags.has(tag.id)) return tag;
    visitedTags.add(tag.id);

    const cacheKey = `${tag.id}`;
    const childrenWithProgress = [];

    // Handle LESSON tags (Standard or Revised)
    if (tag.type === CONSTANTS.LESSON) {
      let lesson = undefined
      let lessonStr = lessonMap[cacheKey];
      lesson = lessonStr? JSON.parse(lessonStr) : undefined
  
      tag[CONSTANTS.PROGRESS] = lesson?.progress || 0;
    }
    else if(tag?.type === 'feedback-lesson') {
      // console.log('inside feedbacklesson')
      // console.log(feedbackTopic)

      tag[CONSTANTS.PROGRESS] = Math.floor(
        (tag.user_answer_count / tag.total_no_of_questions) * 100,
      )

      const daysLeft = getRemainingDays(
        feedbackTopic?.submission_date,
      )
      // console.log('days left')
      // console.log(daysLeft)
      if (daysLeft != null) {
        tag[CONSTANTS.SUBMISSION_DAYS_LEFT] = daysLeft
      }

      if (feedbackTopic && feedbackTopic.aana_evaluation_form_status === CONSTANTS.AANA_STATUSES.SUCCESS) {       
        tag[CONSTANTS.PROGRESS] = 100;
        tag[CONSTANTS.SUBMISSION_DAYS_LEFT] = null;
      } else if (feedbackTopic && feedbackTopic.aana_evaluation_form_status === CONSTANTS.AANA_STATUSES.FAILED) {
        tag[CONSTANTS.PROGRESS] = 99;
      } 
    } else {
      if(tag?.type === 'topic' && tag?.submission_date) {
        // console.log('inside topic')
        feedbackTopic = tag
        // console.log(feedbackTopic)

      } else if (tag?.type === 'topic' && !tag?.submission_date) {
        feedbackTopic = undefined
      }
      const children = (parentChildMap[tag.id] || [])
      let tagProgressSum = 0;
    
      for (const child of children) {
        const updatedChild = await this.crnaCalculateProgressRecursive(
          { ...child },
          userId,
          allTagsMap,
          parentChildMap,
          lessonMap,
          visitedTags = new Set(),
          feedbackTopic
        );
        tagProgressSum += updatedChild[CONSTANTS.PROGRESS] || 0;
        childrenWithProgress.push(updatedChild);
      }
    
      const finalProgress = childrenWithProgress?.length
        ? Math.floor(tagProgressSum / childrenWithProgress.length)
        : 0;
    
      tag[CONSTANTS.PROGRESS] = finalProgress;
    }

    tag[CONSTANTS.STATUS] = tag[CONSTANTS.PROGRESS] === 100
          ? CONSTANTS.COMPLETED
          : tag[CONSTANTS.PROGRESS] > 0
          ? CONSTANTS.INPROGRESS
          : CONSTANTS.START;  

    switch (tag.type) {
      case CONSTANTS.LEVEL:
        tag[CONSTANTS.LESSONS] = childrenWithProgress;
        break;
      case CONSTANTS.TOPIC:
        tag[CONSTANTS.LEVELS] = childrenWithProgress;
        break;
      case CONSTANTS.CATEGORY:
        tag[CONSTANTS.TOPICS] = childrenWithProgress;
        break;
    }
  
    return tag;
  }

  static async buildHierarchyTree(params) {

    let allTags = []
    const parentChildMap = {};  // parentId -> [children]
    const allTagsMap = {};      // tagId -> tag data
    const reviewLessonKeys = [];
    const revisedLessonKeys = [];
    const lessonKeys = [];
    const domains = []
    const categories = []

    allTags = await CrnaTagDal.getTagHierarchy(params)

    for (const tag of allTags) {
      allTagsMap[tag.id] = tag;
  
      if (!parentChildMap[tag.parent_id]) {
        parentChildMap[tag.parent_id] = [];
      }
      parentChildMap[tag.parent_id].push(tag);

      if (tag.type === CONSTANTS.LESSON ) {
        if (tag.title === 'Revised Lesson') {
          revisedLessonKeys.push(`${tag.id}`);
        } else {
          lessonKeys.push(`${tag.id}`);
        }
      }

      if(tag.type === 'domain' && !tag.parent_id) {
        domains.push(tag)
      }      

      if(tag.type === 'category') {
        categories.push(tag)
      } 
    
    }
    
    return { parentChildMap, allTagsMap,
      reviewLessonKeys, revisedLessonKeys, lessonKeys, domains, categories };
    
  }
  

  static async #getPendingCEprogress(params){
    const { userId , pagination} = params;
    const filter = {
      'ct.type': CONSTANTS.TOPIC,
      'cut.user_id': userId
    }
    const _tags = await CrnaTagDal.getCEPendingTags({ filter, pagination })
    const tags = await Promise.all(_tags.map(async tag => {
      
      const topicHierar = await this.buildHierarchyTree([tag.parent_id, userId])
      const parentChildMap = topicHierar?.parentChildMap
      const allTagsMap = topicHierar?.allTagsMap
      const lessonKeys = topicHierar?.lessonKeys
      const categories = topicHierar?.categories

      const [lessons] = await Promise.all([
        await RedisCache.mget(`${CONSTANTS.CACHE_LESSON}${userId}`, lessonKeys),
      ]);

      const lessonMap = Object.fromEntries(
        lessonKeys.map((key, i) => [key, lessons[i]])
        .filter(([_, value]) => value !== null && value !== undefined)
      );

      const recProgress = await this.crnaCalculateProgressRecursive(
        categories.pop(),
        userId,
        allTagsMap,
        parentChildMap,
        lessonMap
      )
      const finalTag = recProgress?.topics?.find(r => r.id == tag.id);
      const ceExpiringIn = finalTag.submission_date ? getRemainingDays(finalTag.submission_date) : null;

      return {
        ...tag,
        ...finalTag,
        status: undefined,
        root_id: undefined,
        level: undefined,
        parent_id: undefined,
        type: undefined,
        ce_expiring_in_days: ceExpiringIn,
        levels: undefined
      };

    }));

    const totalTags = await CrnaTagDal.getCEPendingTags({ filter })
    const _pagination = createPagination(pagination.page, totalTags.length, pagination.limit)
    return { tags, pagination: _pagination }
  }

  static async #getRedeemedCEprogress(params){
    const { userId, pagination } = params;
    const filter = {
      'ct.type': CONSTANTS.TOPIC,
      'cut.aana_evaluation_form_status': CONSTANTS.AANA_STATUSES.SUCCESS,
      'cut.user_id': userId
    }
    const _tags = await CrnaTagDal.getCERedeemedTags({ filter, pagination })
    const tags = _tags.map(tag => {
      const dateKey = Object.keys(tag.aana_evaluation_form_response || {})[0];
    
      return {
        ...tag,
        redemption_date: dateKey,
        aana_evaluation_form_response: undefined // removing original field as we don't need it
      };
    });
    const totalTags = await CrnaTagDal.getCERedeemedTags({ filter })
    const _pagination = createPagination(pagination.page, totalTags.length, pagination.limit)
    return { tags, pagination: _pagination }
  }

  static async userProgress(params) {
    const { redeem_type, user, page, limit } = params;
    const userId = user.id;
    const pagination = { limit: Number(limit), skip: (page -1 ) * limit, page }
    
    if(redeem_type === CONSTANTS.REDEEM_TYPE.PENDING) return this.#getPendingCEprogress({ userId, pagination });
    if(redeem_type === CONSTANTS.REDEEM_TYPE.REDEEMED)return this.#getRedeemedCEprogress({ userId, pagination })
  }
}
module.exports = { UserService };

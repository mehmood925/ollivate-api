const bcrypt = require('bcrypt');
require('dotenv').config();
const jwt = require('jsonwebtoken');
const passCom = require('joi-password-complexity');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { emailService } = require('../utils/email');
const { UserDal, UserTokensDal } = require('../dal/index');
const RedisCache = require('../utils/cache');
const CONST_VARS = require('../constant/constant');
const EmailTemplate = require('../utils/emailTemplate');
const { generateRandomCode } = require('../utils/randomNumberGeneration');
const {
  issueToken,
  issueResetPassToken,
  validatePasswordToken,
  generateTokens,
} = require('../middleware/auth');
const _complexityOptions = {
  min: 8,
  max: 26,
  lowerCase: 1,
  upperCase: 1,
  numeric: 1,
  symbol: 1,
};
const {CONSTANTS} = require("../constant/constant")

class UserService {
  static async register(params) {
    const _existingProfile = await UserDal.getByIndex('email', params.email);
    if (_existingProfile) {
      throw new CustomError(ERROR_CODES.USER_ALREADY_EXISTS);
    }
    const _pass = passCom(_complexityOptions).validate(params.password); // password validation
    if (_pass.error) {
      throw new CustomError(ERROR_CODES.PASS_RULES_ERROR);
    }
    const verificationCode = generateRandomCode();
    const verificationExpiry = new Date(Date.now() + 3 * 60 * 1000).getTime();
    const user = await UserDal.create({
      first_name: params.first_name,
      last_name: params.last_name,
      display_name: params.display_name,
      email: params.email,
      password: bcrypt.hashSync(params.password, bcrypt.genSaltSync(2)),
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
      reset_password_expiry: null,
      onboarding_status: params.onboarding_status,
      terms_and_conditions_accepted: params.terms_and_conditions_accepted,
      isActive: true,
      created_by: null,
      updated_by: null,
    });
    RedisCache.set('USER_OTP_ATTEMPTS', user.id, 1);
    UserService.sendEmailVerificationCode({
      email: params.email,
      verificationCode,
    });
    return { verificationExpiry };
  }

  static sendEmailVerificationCode(params) {
    emailService.sendEmail({
      email: params.email,
      subject: CONST_VARS.CONSTANTS.EMAIL_VERIFICATION_SUBJECT,
      html: EmailTemplate.verificationEmailTemplate(params.verificationCode),
    });
  }

  static async login(params) {
    const _profile = await UserDal.getByIndex('email', params.email);
    if (!_profile) {
      throw new CustomError(ERROR_CODES.INVALID_EMAIL_PASSWORD);
    }
    if (!(await bcrypt.compare(params.password, _profile.password))) {
      throw new CustomError(ERROR_CODES.INVALID_EMAIL_PASSWORD);
    }
    const _isBlocked = await RedisCache.get(
      'BLOCKED_USERS',
      _profile.id
    );
    if(_isBlocked) {
      await UserTokensDal.deleteByIndex('user_id', _profile.id);
      throw new CustomError(ERROR_CODES.BLOCKED_ACCOUNT);
    }
    if (_profile.email_verified === false) {
      throw new CustomError(ERROR_CODES.VERIFY_EMAIL);
    }
    const { accessToken, refreshToken } = generateTokens({
      id: _profile.id,
      email: _profile.email,
    });
    await UserTokensDal.create({
      user_id: _profile.id,
      token: accessToken,
    });
    RedisCache.setWithExpiry(
      'USER_REFRESH_TOKENS',
      _profile.id,
      refreshToken,
      60 * 5
    );

    return { accessToken, refreshToken };
  }

  static async logout(params) {
    const _profile = await UserDal.getByIndex('email', params.user.email);
    if (!_profile) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    await UserTokensDal.deleteByIndex('user_id', _profile.id);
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
    };
  }

  static async updateProfile(params) {
    const _profile = await UserDal.getByIndex('id', params.loggedUser.id);
    if (!_profile) {
      throw new CustomError(ERROR_CODES.INVALID_PASSWORD);
    }
    await UserDal.updateById(_profile.id, [
      {
        column: 'first_name',
        value: params.first_name,
      },
      {
        column: 'last_name',
        value: params.last_name,
      },
      {
        column: 'display_name',
        value: params.display_name,
      },
      {
        column: 'email_notifications',
        value: params.email_notifications,
      },
    ]);
    return true;
  }

  static async updatePassword(params) {
    const _profile = await UserDal.getByIndex('id', params.loggedUser.id);
    if (!_profile) {
      throw new CustomError(ERROR_CODES.INVALID_PASSWORD);
    }
    if (!(await bcrypt.compare(params.password, _profile.password))) {
      throw new CustomError(ERROR_CODES.INVALID_PASSWORD);
    }
    if (params.password === params.newPassword) {
      throw new CustomError(ERROR_CODES.CANNOT_USE_OLD_PASSWORD);
    }
    const _pass = passCom(_complexityOptions).validate(params.newPassword); // password validation
    if (_pass.error) {
      throw new CustomError(ERROR_CODES.PASS_RULES_ERROR);
    }
    await UserDal.updateById(_profile.id, [
      {
        column: 'password',
        value: bcrypt.hashSync(params.newPassword, bcrypt.genSaltSync(2)),
      },
    ]);
    return true;
  }

  static async refreshToken(params) {
    const refreshToken = params.refresh_token;
    if (!refreshToken) return res.sendStatus(401);
    const result = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET,
      async (err, user) => {
        if (err) throw new CustomError(ERROR_CODES.AUTH_TOKEN_EXPIRED);
        const refreshTokenCheck = await RedisCache.get(
          'USER_REFRESH_TOKENS',
          user.id
        );
        if (refreshTokenCheck !== refreshToken)
          throw new CustomError(ERROR_CODES.AUTH_TOKEN_EXPIRED);
        const { accessToken, refreshToken: newRefreshToken } = generateTokens({
          id: user.id,
          email: user.email,
        });
        RedisCache.setWithExpiry(
          'USER_REFRESH_TOKENS',
          user.id,
          newRefreshToken,
          60 * 5
        );
        return { accessToken, refreshToken: newRefreshToken };
      }
    );
    return result;
  }

  static async verifyToken(params) {
    const _decodedToken = validatePasswordToken(params.token);
    if (!_decodedToken) throw new CustomError(ERROR_CODES.TOKEN_FAILED);
    if (_decodedToken === 404) throw new CustomError(ERROR_CODES.TOKEN_FAILED);
    const _tokenCheck = await ResetPasswordTokensDal.getByIndex(
      'token',
      params.token
    );
    if (_tokenCheck.length === 0) {
      throw new CustomError(ERROR_CODES.TOKEN_FAILED);
    }
    return true;
  }

  static async forgetPassword(params) {
    const _profile = await UserDal.getByIndex('email', params.email);
    if (!_profile) {
      return true;
    }
    const _isBlocked = await RedisCache.get(
      'BLOCKED_USERS',
      _profile.id
    );
    if(_isBlocked) {
      await UserTokensDal.deleteByIndex('user_id', _profile.id);
      throw new CustomError(ERROR_CODES.BLOCKED_ACCOUNT);
    }
    let _counter = 0;
    const _currentCounter = await RedisCache.get(
      'FORGET_PASSWORD_CODE_TRIES',
      _profile.id
    );
    if(_currentCounter) _counter = _currentCounter;
    if(_currentCounter >= 3) {
      RedisCache.setWithExpiry(
        'BLOCKED_USERS',
        _profile.id,
        true,
        60 * 5
      );
      await RedisCache.del(
        'FORGET_PASSWORD_CODE_TRIES',
        _profile.id
      );
      await UserTokensDal.deleteByIndex('user_id', _profile.id);
      throw new CustomError(ERROR_CODES.ACCOUNT_BLOCKED);
    }
    console.log({_currentCounter})
    const _code = 1234;
    //const _code = generateRandomCode();
    const _currentTime = new Date(Date.now()).getTime();
    const _oneSecond = 1000;
    const expiryTime =
    CONSTANTS.FORGET_PASSWORD_CODE_EXPIRY_IN_SECONDS * _oneSecond;
    const _codeExpiryTime = _currentTime + expiryTime;
    await UserDal.updateById(_profile.id, [
      {
        column: 'forget_password_otp',
        value: _code,
      },
      {
        column: 'forget_password_otp_expiry',
        value: _codeExpiryTime,
      },
    ]);
    RedisCache.set(
      'FORGET_PASSWORD_CODE_TRIES',
      _profile.id,
      ++_counter
    );
    // const response = await emailService.sendEmail({
    //   email: params.email,
    //   subject: CONST_VARS.CONSTANTS.FORGET_EMAIL_SUBJECT,
    //   body: CONST_VARS.CONSTANTS.FORGET_EMAIL_BODY+_token,
    // });
    // if (response === "ok") return true;
    // else return response;

    // const response = await UserDal.forgetPassword(params);
    return true;
  }

  static async verifyForgetPasswordCode(params) {
    const _profile = await UserDal.getByIndex('email', params.email);
    if (!_profile) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    const _isBlocked = await RedisCache.get(
      'BLOCKED_USERS',
      _profile.id
    );
    if(_isBlocked) {
      await UserTokensDal.deleteByIndex('user_id', _profile.id);
      throw new CustomError(ERROR_CODES.BLOCKED_ACCOUNT);
    }
    if (_profile.forget_password_otp !== params.code) {
      throw new CustomError(ERROR_CODES.WRONG_CODE);
    }
    const currentTime = new Date(Date.now()).getTime()
    if (_profile.forget_password_otp_expiry < currentTime) {
      throw new CustomError(ERROR_CODES.CODE_EXPIRED);
    }
    const resetPassExpiry = currentTime + CONSTANTS.RESET_PASSWORD_ENDPOINT_EXPIRY_IN_SECONDS * 1000;
    await UserDal.updateById(_profile.id, [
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
    RedisCache.del(
      'FORGET_PASSWORD_CODE_TRIES',
      _profile.id,
    );
    // const response = await emailService.sendEmail({
    //   email: params.email,
    //   subject: CONST_VARS.CONSTANTS.FORGET_EMAIL_SUBJECT,
    //   body: CONST_VARS.CONSTANTS.FORGET_EMAIL_BODY+_token,
    // });
    // if (response === "ok") return true;
    // else return response;

    // const response = await UserDal.forgetPassword(params);
    return true;
  }

  static async resetPassword(params) {
    const _profile = await UserDal.getByIndex('email', params.email);
    if (!_profile) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    const _pass = passCom(_complexityOptions).validate(params.password); // password validation
    if (_pass.error) {
      throw new CustomError(ERROR_CODES.PASS_RULES_ERROR);
    }
    const currentTime = new Date(Date.now()).getTime()
    if (!_profile.reset_password_expiry) {
      throw new CustomError(ERROR_CODES.CANNOT_RESET);
    }
    if (_profile.reset_password_expiry < currentTime) {
      throw new CustomError(ERROR_CODES.RESET_PASS_LINK_EXPIRED);
    }
    await UserDal.updateById(_profile.id, [
      {
        column: 'password',
        value: bcrypt.hashSync(params.password, bcrypt.genSaltSync(2)),
      },
      {
        column: 'reset_password_expiry',
        value: null,
      },
    ]);
    return true;
  }

  static async verifyEmail(params) {
    const user = await UserDal.getByIndex('email', params.email);
    if (!user) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    if (user.email_verified === true) {
      throw new CustomError(ERROR_CODES.ALREADY_VERIFIED_EMAIL);
    }
    const blockedUser = await RedisCache.get('BLOCKED_USER', user.id);
    if (blockedUser) {
      throw new CustomError(ERROR_CODES.BLOCK_USER);
    }
    const otpExpiryTime = user.email_verification_otp_expiry;
    const currentTime = new Date(Date.now()).getTime();
    if (currentTime > otpExpiryTime) {
      throw new CustomError(ERROR_CODES.RESEND_CODE);
    }
    if (user.email_verification_otp !== parseInt(params.code, 10)) {
      throw new CustomError(ERROR_CODES.AUTH_CODE_INVALID);
    }
    await RedisCache.del('USER_OTP_ATTEMPTS', user.id);
    await UserDal.updateById(user.id, [
      {
        column: 'email_verified',
        value: true,
      },
    ]);
    return true;
  }

  static async resendCode(params) {
    const user = await UserDal.getByIndex('email', params.email);
    if (!user) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    if (user.email_verified === true) {
      throw new CustomError(ERROR_CODES.ALREADY_VERIFIED_EMAIL);
    }
    const blockedUser = await RedisCache.get('BLOCKED_USER', user.id);
    if (blockedUser) {
      throw new CustomError(ERROR_CODES.BLOCK_USER);
    }

    await UserService.validateAttempts(user);
    RedisCache.incrementWithOriginalExpiry('USER_OTP_ATTEMPTS', user.id);
    const { verificationCode, verificationExpiry } =
      await UserService.handleUserOtpUpdation(user);
    UserService.sendEmailVerificationCode({
      email: params.email,
      verificationCode,
    });
    return { verificationExpiry };
  }

  static async validateAttempts(user) {
    const maxFailedAttempts = 3;
    const attempts = await RedisCache.get('USER_OTP_ATTEMPTS', user.id);

    if (attempts >= maxFailedAttempts) {
      RedisCache.setWithExpiry('BLOCKED_USER', user.id, true, 60 * 60);
      throw new CustomError(ERROR_CODES.USER_IS_BLOCKED);
    }
  }

  static async handleUserOtpUpdation(user) {
    const verificationCode = generateRandomCode();
    const verificationExpiry = new Date(Date.now() + 3 * 60 * 1000).getTime();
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
}
module.exports = { UserService };

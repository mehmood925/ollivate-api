const bcrypt = require('bcrypt');
require('dotenv').config();
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { UserDal, UserTokensDal } = require('../dal/index');
const RedisCache = require('../utils/cache');
const { generateTokens } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

class AdminService {
  static async login(params) {
    const profile = await UserDal.getByIndex('email', params.email);
    if (!profile) {
      throw new CustomError(ERROR_CODES.INVALID_EMAIL_PASSWORD);
    }
    if (profile.role !== CONSTANTS.ADMIN) {
      throw new CustomError(ERROR_CODES.INVALID_EMAIL_PASSWORD);
    }
    if (!(await bcrypt.compare(params.password, profile.password))) {
      throw new CustomError(ERROR_CODES.INVALID_EMAIL_PASSWORD);
    }
    const isBlocked = await RedisCache.get(CONSTANTS.BLOCKED_USERS, profile.id);
    if (isBlocked) {
      throw new CustomError(ERROR_CODES.BLOCK_USER);
    }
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
      CONSTANTS.USER_REFRESH_TOKEN_EXPIRY_IN_SECONDS,
    );
    return {
      accessToken,
      refreshToken,
    };
  }
}
module.exports = { AdminService };

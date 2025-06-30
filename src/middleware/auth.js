require('dotenv').config();
const jwt = require('jsonwebtoken');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { UserDal, UserTokensDal, RoleDal } = require('../dal/index');
const { getUserPermissions } = require('../utils/authorization');
const errorMessages = require('../constant/error-messages');
const updateLastActivePlatform = require('../utils/updateLastActivePlatform');

const verifyAuthToken = async (token) => {
  try {
    const verifiedToken = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
    });
    if (
      !verifiedToken ||
      (verifiedToken.exp && Math.floor(Date.now() / 1000) > verifiedToken.exp)
    ) {
      throw new Error('Authorization header is expired');
    }
    return verifiedToken;
  } catch (error) {
    throw new CustomError(ERROR_CODES.JWT_EXPIRED);
  }
};

const validateAuthToken = (token) => {
  if (!token) throw new CustomError(errorMessages.AUTHORIZATION_HEADER_REQUIRED);
  const [bearer, authToken] = token.split(' ');
  if (bearer !== 'Bearer' || !authToken) return null;
  return authToken;
};

const authMiddleware = (requiredPermission) => async (req, res, next) => {
  try {
    const token = validateAuthToken(req.headers.authorization);
    const verifiedToken = await verifyAuthToken(token);
    const userTokens = await UserTokensDal.getAllByIndex(
      'user_id',
      verifiedToken.id,
    );

    if (!userTokens.some((item) => item.token === token))
      throw new CustomError(errorMessages.INVALID_AUTHORIZATION_HEADER);

    let user = await UserDal.getByIndex('id', verifiedToken.id);
    const permissions = await getUserPermissions(user.id);
    if (!user?.is_active)
      throw new CustomError(errorMessages.USER_NOT_AUTHORIZED);
    // if (!permissions.includes(requiredPermission))
    //   throw new CustomError(errorMessages.LACK_OF_PERMISSIONS);
    let roleTitle = await RoleDal.getByIndex('id', user.role_id);
    user.role_title = roleTitle.title;
    if (!user.email_verified) throw new CustomError(ERROR_CODES.VERIFY_EMAIL);
    delete user.password;
    req.headers.loggedUser = user;
    req.headers.token = token;
    await updateLastActivePlatform(req)
    return next();
  } catch (error) {
    return next(error);
  }
};

const generateTokens = (payload) => ({
  accessToken: jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRATION,
  }),
  refreshToken: jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRATION,
  }),
});

module.exports = { authMiddleware, generateTokens };

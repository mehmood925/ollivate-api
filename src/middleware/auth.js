require('dotenv').config();
const jwt = require('jsonwebtoken');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { UserDal, UserTokensDal, RoleDal } = require('../dal/index');
const { getUserPermissions } = require('../utils/authorization');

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
    throw new Error(error.message);
  }
};

const validateAuthToken = (token) => {
  if (!token) throw new Error('Authorization header is required');
  const [bearer, authToken] = token.split(' ');
  if (bearer !== 'Bearer' || !authToken) return null;
  return authToken;
};

const authMiddleware = (roles) => async (req, res, next) => {
  try {
    const token = validateAuthToken(req.headers.authorization);
    const verifiedToken = await verifyAuthToken(token);
    const userTokens = await UserTokensDal.getAllByIndex(
      'user_id',
      verifiedToken.id,
    );

    if (!userTokens.some((item) => item.token === token))
      throw new Error('Authorization header is invalid');

    const user = await UserDal.getByIndex('id', verifiedToken.id);
    const role = await RoleDal.getByIndex('id', user.role_id)
    // const permissions = await getUserPermissions(user.id, 'api_endpoint')
    if (!user?.is_active || !roles.includes(role?.title))
      throw new Error('User is not authorized');
    if (!user.email_verified) throw new CustomError(ERROR_CODES.VERIFY_EMAIL);
    delete user.password;
    req.headers.loggedUser = user;
    req.headers.token = token;
    return next();
  } catch (error) {
    return res
      .status(error.message == ERROR_CODES.VERIFY_EMAIL.message ? 400 : 401)
      .send({
        code: error.message == ERROR_CODES.VERIFY_EMAIL.message ? 400 : 401,
        message: error.message,
        result: null,
      });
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

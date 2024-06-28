require('dotenv').config();
const jwt = require('jsonwebtoken');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { UserDal, UserTokensDal } = require('../dal/index');

const verify = async (token, done) => {
  jwt.verify(token, process.env.JWT_SECRET, {}, async (err, decoded) => {
    if (err) {
      switch (err.message) {
        case 'jwt expired':
          return done(ERROR_CODES.AUTH_TOKEN_EXPIRED);
        case 'invalid token':
          return done(ERROR_CODES.AUTH_TOKEN_INVALID);
        default:
          return done(ERROR_CODES.AUTH_TOKEN_INVALID);
      }
    } else {
      const userTokens = await UserTokensDal.getAllByIndex(
        'user_id',
        decoded.id,
      );
      const tokenExists = userTokens.some((item) => item.token === token);
      if (!tokenExists) return done(ERROR_CODES.AUTH_TOKEN_INVALID);
      const user = await UserDal.getByIndex('id', decoded.id);
      if (!user) return done(ERROR_CODES.AUTH_TOKEN_INVALID);
      if (!user.email_verified) return done(ERROR_CODES.VERIFY_EMAIL);
      return user && user.id
        ? done(null, user)
        : done(ERROR_CODES.AUTH_TOKEN_EXPIRED);
    }
  });
};

// eslint-disable-next-line consistent-return
const authMiddleware = async (req, res, next) => {
  try {
    if (!req.headers.authorization) {
      throw new CustomError(ERROR_CODES.AUTH_TOKEN_REQUIRED);
    }
    const tokens = req.headers.authorization.split(' ');
    if (
      tokens &&
      tokens.length > 0 &&
      tokens[0] === 'Bearer' &&
      tokens[1] &&
      tokens[1] !== 'null'
    ) {
      verify(tokens[1], (err, user) => {
        if (err) {
          return res
            .status(401)
            .send({ code: 401, message: err.message, result: null });
        }
        req.headers.loggedUser = user;
        return next();
      });
    } else {
      return res
        .status(401)
        .send({ code: 401, message: 'Authorization header is required' });
    }
  } catch (error) {
    // console.log('error', 'policy list error in authentication', {
    //   meta: { error: error.stack },
    // });
    next(error);
  }
};

const generateTokens = (payload) => {
  const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRATION,
  });
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRATION,
  });
  return { accessToken, refreshToken };
};

module.exports = {
  authMiddleware,
  generateTokens,
};

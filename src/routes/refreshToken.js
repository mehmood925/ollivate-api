const express = require('express');
const refreshTokenRouter = express.Router();
const { UserController } = require('../controllers/user');
const validationMiddleware = require('../middleware/validation');
const refreshTokenValidations = require('../validations/refreshToken');
const { authMiddleware } = require('../middleware/auth');

refreshTokenRouter.post(
  '/refresh-token',
 // validationMiddleware(refreshTokenValidations.refreshToken),
  UserController.refreshToken
);
module.exports = refreshTokenRouter;

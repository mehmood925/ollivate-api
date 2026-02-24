const express = require('express');
const { UserController } = require('../controllers/user');
const validationMiddleware = require('../middleware/validation');
const refreshTokenValidations = require('../validations/refreshToken');

const refreshTokenRouter = express.Router();
refreshTokenRouter.post(
  '/refreshToken',
  validationMiddleware(refreshTokenValidations.refreshToken),
  UserController.refreshToken,
);
module.exports = refreshTokenRouter;

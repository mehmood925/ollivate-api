const express = require('express');
const { UserResponseController } = require('../controllers/userResponse');
const validationMiddleware = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const userResponseValidations = require('../validations/userResponse');

const userResponseRouter = express.Router();
userResponseRouter.post(
  '/saveUserResponse',
  authMiddleware,
  validationMiddleware(userResponseValidations.saveUserResponse),
  UserResponseController.saveUserResponse,
);
module.exports = userResponseRouter;

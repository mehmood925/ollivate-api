const express = require('express');
const { UserResponseController } = require('../controllers/userResponse');
const validationMiddleware = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const userResponseValidations = require('../validations/userResponse');
const { CONSTANTS } = require('../constant/constant');

const userResponseRouter = express.Router();
userResponseRouter.post(
  '/saveUserResponse',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(userResponseValidations.saveUserResponse),
  UserResponseController.saveUserResponse,
);

userResponseRouter.post(
  '/saveReviewQuestionResponse',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(userResponseValidations.saveReviewQuestionResponse),
  UserResponseController.saveReviewQuestionResponse,
);
module.exports = userResponseRouter;

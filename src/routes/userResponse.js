const express = require('express');
const { UserResponseController } = require('../controllers/userResponse');
const validationMiddleware = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const questionSubmissionValidation = require('../validations/submitQuestionResponse');
const { CONSTANTS } = require('../constant/constant');

const userResponseRouter = express.Router();
userResponseRouter.post(
  '/saveUserResponse',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(questionSubmissionValidation.submitQuestionResponse),
  UserResponseController.submitQuestionResponse,
);

userResponseRouter.post(
  '/saveReviewQuestionResponse',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(questionSubmissionValidation.submitRewiewQuestion),
  UserResponseController.submitRewiewQuestion,
);

userResponseRouter.post(
  '/saveExamQuestionResponse',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(questionSubmissionValidation.submitExamQuestion),
  UserResponseController.submitExamQuestion,
);

module.exports = userResponseRouter;

const express = require('express');
const { UserResponseController } = require('../controllers/userResponse');
const validationMiddleware = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const questionSubmissionValidation = require('../validations/submitQuestionResponse');
const { CONSTANTS } = require('../constant/constant');

const userResponseRouter = express.Router();
userResponseRouter.post(
  '/saveUserResponse',
  authMiddleware('save-user-response'),
  validationMiddleware(questionSubmissionValidation.submitQuestionResponse),
  UserResponseController.submitQuestionResponse,
);

userResponseRouter.post(
  '/saveReviewQuestionResponse',
  authMiddleware('save-review-question-response'),
  validationMiddleware(questionSubmissionValidation.submitRewiewQuestion),
  UserResponseController.submitRewiewQuestion,
);

userResponseRouter.post(
  '/saveExamQuestionResponse',
  authMiddleware('user_response:save_exam_question_response'),
  validationMiddleware(questionSubmissionValidation.submitExamQuestion),
  UserResponseController.submitExamQuestion,
);

userResponseRouter.post(
  '/saveUserRedoResponse',
  authMiddleware('save-user-redo-response'),
  validationMiddleware(questionSubmissionValidation.submitRedoQuestionResponse),
  UserResponseController.submitRedoQuestionResponse,
);

userResponseRouter.post(
  '/saveUserSpaceRepetitionResponse',
  authMiddleware('save-user-space-repetition-response'),
  validationMiddleware(questionSubmissionValidation.SubmitSpaceRepetitionResponse),
  UserResponseController.submitSpaceRepetitionResponse,
);




module.exports = userResponseRouter;

const express = require('express');
const { EvaluationFormController } = require('../controllers/evaluationForm');
const validationMiddleware = require('../middleware/validation');
const evaluationFormValidations = require('../validations/evaluation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

const router = express.Router();
router.post(
  '/submit',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(evaluationFormValidations.submit),
  EvaluationFormController.submit,
);
router.get(
  '/getQuestionsByEvaluationForm',
  authMiddleware('questions-by-evaluation-form'),
  TagController.listQuestionsByLesson,
)

module.exports = router;

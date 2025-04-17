const express = require('express');
const { EvaluationFormController } = require('../controllers/evaluationForm');
const validationMiddleware = require('../middleware/validation');
const evaluationFormValidations = require('../validations/evaluation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const IS_GET = true;
const router = express.Router();
router.post(
  '/submit',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(evaluationFormValidations.submit),
  EvaluationFormController.submit,
);


router.get(
  '/getEvaluationForm',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(evaluationFormValidations.getEvaluationForm, IS_GET),
  EvaluationFormController.getEvaluationForm,
);


router.post(
  '/submitQuestion',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(evaluationFormValidations.submitQuestion),
  EvaluationFormController.submitQuestion,
);



module.exports = router;

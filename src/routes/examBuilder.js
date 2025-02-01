const express = require('express');
const { ExamBuilderController } = require('../controllers/examBuilder');
const { authMiddleware } = require('../middleware/auth');
const { canUserCreateExam } = require('../middleware/examBuilder');
const { CONSTANTS } = require('../constant/constant');
const examBuilderRouter = express.Router();


const validationMiddleware = require('../middleware/validation');
const examValidations = require('../validations/examBuilder');
examBuilderRouter.post(
  '/create',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(examValidations.createExamSchema),
  canUserCreateExam,
  ExamBuilderController.create
);



examBuilderRouter.delete(
  '/delete/:id',
  authMiddleware([CONSTANTS.USER]),
  ExamBuilderController.deleteExam
);

examBuilderRouter.get(
  '/getExams',
  authMiddleware([CONSTANTS.USER]),
  ExamBuilderController.getExams
);

examBuilderRouter.get(
  '/:examId', 
  authMiddleware([CONSTANTS.USER]),
  ExamBuilderController.getExamById);

module.exports = examBuilderRouter;
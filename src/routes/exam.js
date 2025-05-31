const express = require('express');
const { ExamController } = require('../controllers/exam');
const { authMiddleware } = require('../middleware/auth');
const { canUserCreateExam } = require('../middleware/examEligibility');
const { CONSTANTS } = require('../constant/constant');
const validationMiddleware = require('../middleware/validation');
const examValidations = require('../validations/exam');
const router = express.Router();
router.post(
  '/create',
  authMiddleware('exam:create'),
  validationMiddleware(examValidations.createExamSchema),
  // canUserCreateExam,
  ExamController.createExam,
);

router.post(
  '/listExams',
  authMiddleware('exam:list'),
  validationMiddleware(examValidations.ListExamsSchema),
  ExamController.listExams,
);

router.get(
  '/getExamById',
  authMiddleware('exam:single'),
  validationMiddleware(examValidations.getExamById, (isGet = true)),
  ExamController.getExamById,
);

router.get(
  '/examSummary',
  authMiddleware('exam:summary'),
  validationMiddleware(examValidations.examSummary, (isGet = true)),
  ExamController.examSummary,
);

router.post(
  '/retakeExam',
  authMiddleware('exam:retake'),
  validationMiddleware(examValidations.retakeExam),
  // canUserCreateExam,
  ExamController.retakeExam,
);

router.delete(
  '/deleteExam',
  authMiddleware('exam:delete'),
  validationMiddleware(examValidations.deleteExam, (isGet = true)),
  ExamController.deleteExam,
);

router.get(
  '/listQuestionsByExam',
  authMiddleware('exam:list_questions_by_exam'),
  ExamController.listQuestionsByExam,
);

router.get(
  '/listPreExams',
  authMiddleware('exam:list_pre_exams'),
  validationMiddleware(examValidations.listPreExamsSchema, (isGet = true)),
  ExamController.listPreExams,
);

module.exports = router;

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
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(examValidations.createExamSchema),
  // canUserCreateExam,
  ExamController.createExam,
);

router.post(
  '/listExams',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(examValidations.ListExamsSchema),
  ExamController.listExams,
);

router.get(
  '/getExamById',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(examValidations.getExamById, (isGet = true)),
  ExamController.getExamById,
);

router.get(
  '/examSummary',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(examValidations.examSummary, (isGet = true)),
  ExamController.examSummary,
);

router.post(
  '/retakeExam',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(examValidations.retakeExam),
  // canUserCreateExam,
  ExamController.retakeExam,
);

router.delete(
  '/deleteExam',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(examValidations.deleteExam, (isGet = true)),
  ExamController.deleteExam,
);

router.get(
  '/listQuestionsByExam',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  ExamController.listQuestionsByExam,
);

module.exports = router;

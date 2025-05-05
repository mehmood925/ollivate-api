const express = require('express');
const { AanaController } = require('../controllers/aana');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const validationMiddleware = require('../middleware/validation');
const aanaValidations = require('../validations/aana');

const router = express.Router();
router.post(
    '/member',
    authMiddleware([CONSTANTS.USER]),
    validationMiddleware(aanaValidations.validateAanaMember),
    AanaController.verfiyAanaMember,
  );
  router.post(
    '/submitReport',
    authMiddleware([CONSTANTS.USER]),
    // validationMiddleware(aanaValidations.submitCeCredits),
    AanaController.submitReport,
  );

router.get(
  '/:topic_id/certificate',
  authMiddleware('aana-certificate'),
  validationMiddleware(aanaValidations.aanaCertificate, true),
  AanaController.aanaCertificate,
);

module.exports = router;

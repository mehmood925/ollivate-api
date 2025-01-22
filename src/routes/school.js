const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const { SchoolControllerController } = require('../controllers/school');
const validationMiddleware = require('../middleware/validation');
const schoolValidation = require('../validations/school');

const router = express.Router();
router.get(
  '/',
  authMiddleware([CONSTANTS.USER]),
  SchoolControllerController.listSchools,
);

router.post(
    '/',
    authMiddleware([CONSTANTS.USER]),
    validationMiddleware(schoolValidation.saveSchool),
    SchoolControllerController.saveSchool,
);

module.exports = router;

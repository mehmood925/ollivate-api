const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const { SchoolController } = require('../controllers/school');
const validationMiddleware = require('../middleware/validation');
const schoolValidation = require('../validations/school');

const router = express.Router();
router.get(
  '/',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  SchoolController.listSchools,
);

router.post(
    '/',
    authMiddleware([CONSTANTS.ROLE_SRNA]),
    validationMiddleware(schoolValidation.saveSchool),
    SchoolController.saveSchool,
);

module.exports = router;

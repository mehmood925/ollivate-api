const express = require('express');
const validationMiddleware = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const userStarredValidations = require('../validations/userStarred');
const { UserStarredController } = require('../controllers/userStarred');

const router = express.Router();
router.post(
  '/',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(userStarredValidations.starQuestion),
  UserStarredController.starQuestion,
);

router.get(
  '/',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(userStarredValidations.getAllUserStarred, true),
  UserStarredController.getAllUserStarred,
);

router.delete(
  '/:id',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  UserStarredController.deleteUserStarred,
);
module.exports = router;

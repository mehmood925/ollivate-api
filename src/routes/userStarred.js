const express = require('express');
const validationMiddleware = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const userStarredValidations = require('../validations/userStarred');
const { UserStarredController } = require('../controllers/userStarred');

const router = express.Router();
router.post(
  '/',
  authMiddleware('add-user-star-in-question'),
  validationMiddleware(userStarredValidations.starQuestion),
  UserStarredController.starQuestion,
);

router.get(
  '/',
  authMiddleware('list-user-starred-question'),
  validationMiddleware(userStarredValidations.getAllUserStarred, true),
  UserStarredController.getAllUserStarred,
);

router.delete(
  '/:id',
  authMiddleware('delete-user-star'),
  UserStarredController.deleteUserStarred,
);
module.exports = router;

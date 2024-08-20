const express = require('express');
const { UserTagController } = require('../controllers/userTag');
const validationMiddleware = require('../middleware/validation');
const userTagValidations = require('../validations/userTag');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

const userTagRouter = express.Router();

userTagRouter.post(
  '/saveUserTag',
  validationMiddleware(userTagValidations.saveUserTag),
  authMiddleware([CONSTANTS.USER]),
  UserTagController.saveUserTag,
);

userTagRouter.get(
  '/listCourseCatalog',
  authMiddleware([CONSTANTS.USER]),
  UserTagController.listCourseCatalog,
);

userTagRouter.post(
  '/saveTopicStatus',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(userTagValidations.saveTopicStatus),
  UserTagController.saveTopicStatus,
);

userTagRouter.get(
  '/listCatalogStats',
  authMiddleware([CONSTANTS.USER]),
  UserTagController.listCatalogStats,
);

userTagRouter.post(
  '/saveLevelStatus',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(userTagValidations.saveLevelStatus),
  UserTagController.saveLevelStatus,
);

module.exports = userTagRouter;

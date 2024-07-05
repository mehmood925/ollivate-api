const express = require('express');
const { UserTagController } = require('../controllers/userTag');
const validationMiddleware = require('../middleware/validation');
const userTagValidations = require('../validations/userTag');
const { authMiddleware } = require('../middleware/auth');

const userTagRouter = express.Router();

userTagRouter.post(
  '/saveUserTag',
  validationMiddleware(userTagValidations.saveUserTag),
  authMiddleware,
  UserTagController.saveUserTag,
);

userTagRouter.get(
  '/listCourseCatalog',
  authMiddleware,
  UserTagController.listCourseCatalog,
);

userTagRouter.post(
  '/saveTopicStatus',
  authMiddleware,
  validationMiddleware(userTagValidations.saveTopicStatus),
  UserTagController.saveTopicStatus,
);

userTagRouter.get(
  '/listCatalogStats',
  authMiddleware,
  UserTagController.listCatalogStats,
);

module.exports = userTagRouter;

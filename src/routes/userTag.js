const express = require('express');
const { UserTagController } = require('../controllers/userTag');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

const userTagRouter = express.Router();

userTagRouter.get(
  '/listCourseCatalog',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  UserTagController.listCourseCatalog,
);

userTagRouter.get(
  '/listCatalogStats',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  UserTagController.listCatalogStats,
);

module.exports = userTagRouter;

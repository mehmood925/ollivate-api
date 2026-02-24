const express = require('express');
const { UserTagController } = require('../controllers/userTag');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

const userTagRouter = express.Router();

userTagRouter.get(
  '/listCourseCatalog',
  authMiddleware('user_tag:list_course_catalog'),
  UserTagController.listCourseCatalog,
);

userTagRouter.get(
  '/listCatalogStats',
  authMiddleware('user_tag:list_catalog_stats'),
  UserTagController.listCatalogStats,
);

module.exports = userTagRouter;

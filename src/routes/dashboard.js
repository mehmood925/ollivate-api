const express = require('express');
const { DashboardController } = require('../controllers/dashboard');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const validationMiddleware = require('../middleware/validation');
const dashboardValidations = require('../validations/dashboard');

const router = express.Router();
router.get(
  '/admin/userCount',
  authMiddleware([CONSTANTS.ADMIN]),
  DashboardController.userCount,
);
router.get(
  '/admin/userBreakdown',
  authMiddleware([CONSTANTS.ADMIN]),
  DashboardController.userBreakdown,
);

router.get(
  '/admin/questionStats',
  authMiddleware([CONSTANTS.ADMIN]),
  DashboardController.questionStats,
);

router.post(
  '/admin/questionStatistics',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(dashboardValidations.questionStatistics),
  DashboardController.questionStatistics,
);

router.get(
  '/admin/dropdownCategories',
  authMiddleware([CONSTANTS.ADMIN]),
  // validationMiddleware(dashboardValidations.dropdownCategories, (isGet = true)),
  DashboardController.dropdownCategories,
);

module.exports = router;

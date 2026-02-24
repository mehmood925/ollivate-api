const express = require('express');
const { DashboardController } = require('../controllers/dashboard');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const validationMiddleware = require('../middleware/validation');
const dashboardValidations = require('../validations/dashboard');

const router = express.Router();
router.get(
  '/admin/userCount',
  authMiddleware('admin-user-count'),
  DashboardController.userCount,
);
router.get(
  '/admin/userBreakdown',
  authMiddleware('admin-user-breakdown'),
  validationMiddleware(dashboardValidations.userBreakdown, (isGet = true)),
  DashboardController.userBreakdown,
);

router.get(
  '/admin/questionStats',
  authMiddleware('admin-question-stats'),
  validationMiddleware(dashboardValidations.questionStats, (isGet = true)),
  DashboardController.questionStats,
);

router.post(
  '/admin/questionStatistics',
  authMiddleware('admin-question-statistics'),
  validationMiddleware(dashboardValidations.questionStatistics),
  DashboardController.questionStatistics,
);

router.get(
  '/admin/dropdownCategories',
  authMiddleware('admin-dropdown-categories'),
  // validationMiddleware(dashboardValidations.dropdownCategories, (isGet = true)),
  DashboardController.dropdownCategories,
);

module.exports = router;

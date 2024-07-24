const express = require('express');
const { DashboardController } = require('../controllers/dashboard');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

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

router.get(
  '/admin/questionStatistics',
  authMiddleware([CONSTANTS.ADMIN]),
  DashboardController.questionStatistics,
);

module.exports = router;

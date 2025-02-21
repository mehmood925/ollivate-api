const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const { StreakHistoryController } = require('../controllers/streakHistory');

const router = express.Router();
router.get(
  '/',
  authMiddleware([CONSTANTS.USER]),
  StreakHistoryController.listUserStreaks,
);

module.exports = router;
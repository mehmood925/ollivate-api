const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const { StreakHistoryController } = require('../controllers/streakHistory');

const router = express.Router();
router.get(
  '/',
  authMiddleware('streak_history:list'),
  StreakHistoryController.listUserStreaks,
);

module.exports = router;
const express = require('express');
const { LeaderboardController } = require('../controllers/leaderboard');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

const router = express.Router();
router.get(
  '/leaderboardStandings',
  authMiddleware([CONSTANTS.USER]),
  LeaderboardController.leaderboardStandings,
);

module.exports = router;

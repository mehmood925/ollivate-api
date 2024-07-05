const express = require('express');
const { LeaderboardController } = require('../controllers/leaderboard');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.get(
  '/leaderboardStandings',
  authMiddleware,
  LeaderboardController.leaderboardStandings,
);

module.exports = router;

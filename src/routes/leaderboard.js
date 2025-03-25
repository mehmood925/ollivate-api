const express = require('express');
const { LeaderboardController } = require('../controllers/leaderboard');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const validationMiddleware = require('../middleware/validation');
const leaderboardValidation = require('../validations/leaderboard');

const router = express.Router();
router.get(
  '/leaderboardStandings',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(leaderboardValidation.leaderboardStandings, true),
  LeaderboardController.leaderboardStandings,
);

module.exports = router;

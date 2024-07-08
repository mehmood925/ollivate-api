const { LeaderboardService } = require('../service/leaderboard');
const { responseHandler } = require('../utils/response');

class LeaderboardController {
  static async leaderboardStandings(req, res, next) {
    try {
      const result = await LeaderboardService.leaderboardStandings({
        loggedUser: req.headers.loggedUser,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { LeaderboardController };

const { LeaderboardService } = require('../service/leaderboard');
const { responseHandler } = require('../utils/response');

class LeaderboardController {
  static async leaderboardStandings(req, res, next) {
    try {
      const { headers, query } = req;
      const { filter, include_best_filter, direction = "around", page, limit } = query;
      const { loggedUser } = headers
      
      const result = await LeaderboardService.leaderboardStandings({
        loggedUser,
        filter,
        include_best_filter,
        direction,
        page,
        limit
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

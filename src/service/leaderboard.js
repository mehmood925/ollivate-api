require('dotenv').config();
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { UserDal } = require('../dal/index');

class LeaderboardService {
  static async leaderboardStandings(params) {
    let { filter, loggedUser, include_best_filter, direction } = params;
  
    const user = await UserDal.getByIndex('id', loggedUser.id);
    if (!user) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    const result = {};
    if(include_best_filter === "true"){
      const mainFilters = ['state', 'school', 'graduation_year', 'all'];
      const bestFilter = await UserDal.getBestFilterForUser(user);
      result.bestFilter = bestFilter;
      filter = {
        [ mainFilters.includes(bestFilter) ? 'main' : 'date' ]: bestFilter
      }
    } 

    result.pagination = await UserDal.getLeaderBoardPaginationParams(user, filter, direction);
    result.leaderboard = await UserDal.getLeaderboardStats(user, filter, direction, result.pagination?.loggedInRank ?? 0);

    result.loggedUser = result.leaderboard.find(u => u.id === user.id) || null;
    result.existsInTopTwenty = result.leaderboard.some((_user) => _user.id === user.id);

    return result;
  }
}
module.exports = { LeaderboardService };

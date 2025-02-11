require('dotenv').config();
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { UserDal } = require('../dal/index');
const { CONSTANTS } = require('../constant/constant');

class LeaderboardService {
  static async leaderboardStandings(params) {
    let { filter, loggedUser, include_best_filter, direction, page, limit } = params;
    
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
    const loggedInUserRank = result.pagination?.loggedInRank;

    const pagination = {};
    if(direction === "before"){
      const skip = loggedInUserRank - CONSTANTS.LEADER_BOARD_STANDING_SURROUNDING_USERS - (page * limit) - 1;
      const totalRecords = result.pagination.totalRecords;
      pagination.limit = page == result.pagination.pagesBefore && (totalRecords % 10) == 0 ? limit : ((loggedInUserRank - limit) % 10) - 1;
      pagination.skip = skip > 0 ? skip : 0;
      
      console.log("********* Before", pagination)
    }

    if(direction === "after"){
      const skip = loggedInUserRank + CONSTANTS.LEADER_BOARD_STANDING_SURROUNDING_USERS + (page - 1 * limit) + 1;
      pagination.limit = limit;
      pagination.skip = skip;

      console.log("********* After", pagination)
    }

    result.leaderboard = await UserDal.getLeaderboardStats(user, filter, direction, loggedInUserRank);

    result.loggedUser = result.leaderboard.find(u => u.id === user.id) || null;
    result.existsInTopTwenty = result.leaderboard.some((_user) => _user.id === user.id);

    return result;
  }
}
module.exports = { LeaderboardService };

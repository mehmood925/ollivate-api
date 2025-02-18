require('dotenv').config();
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { UserDal } = require('../dal/index');
const { CONSTANTS } = require('../constant/constant');
const errorMessages = require('../constant/error-messages');
const RedisCache = require('../utils/cache');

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
      // result.bestFilter = bestFilter;
      filter = {
        [ mainFilters.includes(bestFilter) ? 'main' : 'date' ]: bestFilter
      }
      result.bestFilter = filter
    } 

    result.pagination = await UserDal.getLeaderBoardPaginationParams(user, filter);
    const loggedInUserRank = result.pagination?.loggedInRank;

    const pagination = {};
    if(direction === "before"){
      if(page > result.pagination.pagesBefore) throw new CustomError(errorMessages.INVALID_PAGE)

      const skip = loggedInUserRank - CONSTANTS.LEADER_BOARD_STANDING_SURROUNDING_USERS - (page * limit) - 1;
      const totalRecords = result.pagination.totalRecords;
      pagination.limit = page == result.pagination.pagesBefore && (totalRecords % 10) == 0 ? limit : ((loggedInUserRank - limit) % 10) - 1;
      pagination.skip = skip > 0 ? skip : 0;
    }

    if(direction === "after"){
      if(page > result.pagination.pagesAfter) throw new CustomError(errorMessages.INVALID_PAGE)
      const skip = loggedInUserRank + CONSTANTS.LEADER_BOARD_STANDING_SURROUNDING_USERS + ((page - 1) * limit);
      pagination.limit = limit;
      pagination.skip = skip;
    }
    
    const loggedUserRanking = result.pagination.loggedInRank;
    const cachedUserRanking = await RedisCache.get(CONSTANTS.USER_LEADERBOARD_RANKING, user.id);
    if(loggedUserRanking){
      result.loggedUserRankingUpdated = !cachedUserRanking ? false : loggedUserRanking != cachedUserRanking;
      if(!cachedUserRanking || loggedUserRanking != cachedUserRanking) RedisCache.set(CONSTANTS.USER_LEADERBOARD_RANKING, user.id,loggedUserRanking)
    }

    delete result.pagination['loggedInRank'];
    result.leaderboard = await UserDal.getLeaderboardStats(user, filter, pagination);
    result.loggedUser = result.leaderboard.find(_user => _user.id == user.id);
    result.existsInTopTwenty =  result.leaderboard.some((_user) => _user.id === user.id);

    return result;
  }
}
module.exports = { LeaderboardService };

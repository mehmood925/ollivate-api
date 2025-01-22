require('dotenv').config();
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const { UserDal } = require('../dal/index');

class LeaderboardService {
  static async leaderboardStandings(params) {
    const user = await UserDal.getByIndex('id', params.loggedUser.id);
    if (!user) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    const leaderboard = await UserDal.getLeaderboardStats(user.id);
    const loggedUser = leaderboard.find(u => u.id === user.id);
    const existsInTopTwenty = leaderboard.some((_user) => _user.id === user.id);
    return {
      existsInTopTwenty,
      loggedUser,
      leaderboard,
    };
  }
}
module.exports = { LeaderboardService };

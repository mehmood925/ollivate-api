const { CONSTANTS } = require('../constant/constant');
const { StreakHistoryService } = require('../service/streakHistory');
const { responseHandler } = require('../utils/response');

class StreakHistoryController {
  static async listUserStreaks(req, res, next) {
    try {
      const { loggedUser } = req.headers
      const pagination = { skip: 0, limit: CONSTANTS.STREAK_HISTORY_RECORDS_GET_LIMIT }
      const filters = { user_id: loggedUser.id }
      const result = await StreakHistoryService.listStreaks({ pagination, filters, user: loggedUser });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { StreakHistoryController };
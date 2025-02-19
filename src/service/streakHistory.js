const { DateTime } = require("luxon");
const { StreakHistoryDal } = require("../dal/streakHistory");
const { CONSTANTS } = require("../constant/constant");

class StreakHistoryService {

  static #generateStreakRecords(streakResults, userTimezone) {
      const streakSet = new Set();
  
      // Process existing records
      streakResults.forEach(record => {
          let createdAt;
          if (record.created_at instanceof Date) {
              createdAt = DateTime.fromJSDate(record.created_at, { zone: "utc" });
          } else {
              createdAt = DateTime.fromISO(record.created_at, { zone: "utc" });
          }
          const formattedDate = createdAt.setZone(userTimezone).toFormat(CONSTANTS.DATE_RESPONSE_FORMAT);
          streakSet.add(formattedDate);
      });
  
      const streakRecords = [];
      
      // Generate 30 days (including today)
      for (let i = 0; i < CONSTANTS.STREAK_HISTORY_RECORDS_GET_LIMIT; i++) {
          const date = DateTime.now().setZone(userTimezone).minus({ days: i }).toFormat(CONSTANTS.DATE_RESPONSE_FORMAT);
  
          if (streakSet.has(date)) {
              streakRecords.push({
                streaked_date: date,
                hasStreak: true
              });
          } else {
              streakRecords.push({
                  streaked_date: date,
                  hasStreak: false,
              });
          }
      }
  
      return streakRecords.reverse(); // Ensure order from oldest to newest
  }
  
  static async listStreaks(params){
    const { filters = {}, pagination, user } = params;
    const streaks = await StreakHistoryDal.getAllByFilter(filters, pagination);
    const timezone = user.timezone || 'UTC'; // Default to UTC if user timezone is not provided
    return this.#generateStreakRecords(streaks, timezone)
  }
}

module.exports = { StreakHistoryService };
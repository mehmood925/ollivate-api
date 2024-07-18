require('dotenv').config();
const { UploadHistoryDal } = require('../dal/uploadHistory');
const { TagDal } = require('../dal/tag');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { CONSTANTS } = require('../constant/constant');

class UploadHistoryService {
  static async fetchFileProgress(creationTime) {
    const creationTimeDate = new Date(creationTime);
    const creationTimeEpoc = Math.floor(creationTimeDate.getTime() / 1000);
    const fileHistory = await UploadHistoryDal.getByIndex(
      'creation_time',
      creationTimeEpoc,
    );
    if (!fileHistory) {
      throw new CustomError(ERROR_CODES.ERROR_IN_FETCHING_HISTORY);
    }
    const currentTagCount = await TagDal.getCountByCreationTime(creationTime);
    let progress = (currentTagCount / fileHistory.total_tag_count) * 100;
    if (fileHistory.status === CONSTANTS.COMPLETED) {
      progress = 100;
    } else if (progress >= 100) {
      progress = 99.7;
    } else if (progress === 0) {
      progress = 59.5;
    }
    return {
      progress,
    };
  }
}
module.exports = { UploadHistoryService };

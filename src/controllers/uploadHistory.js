const { UploadHistoryService } = require('../service/uploadHistory');
const { responseHandler } = require('../utils/response');

class UploadHistoryController {
  static async fetchFileProgress(req, res, next) {
    try {
      const result = await UploadHistoryService.fetchFileProgress(
        req.query.creationTime,
      );
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { UploadHistoryController };

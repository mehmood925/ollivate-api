const AanaService = require('../service/aana');

class AanaController {
  static async verfiyAanaMember(req, res, next) {
    try {
      const params = req.body;
      const result = await AanaService.verfiyAanaMember(params);
      if (result) {
        return res.status(200).json({
          success: true,
          data: result,
        });
      }
      return res.status(400).json({
        success: false,
        data: null,
      });
    } catch (error) {
      next(error);
    }
  }

  static async submitReport(req, res, next) {
    try {
      const params = req.body;
      const result = await AanaService.submitReport(params);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = { AanaController };

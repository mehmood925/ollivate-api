const AnaCreditService = require('../service/aana');

class AnaCreditController {
  static async verfiyAanaMember(req, res, next) {
    try {
      const params = req.body;
      const result = await AnaCreditService.verfiyAanaMember(params);
      return res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async submitReport(req, res, next) {
    try {
      const params = req.body;
      const result = await AnaCreditService.submitReport(params);
      return res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }
  
}

module.exports = AnaCreditController;

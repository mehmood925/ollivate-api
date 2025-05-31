const { responseHandler } = require('../utils/response');
const { EvaluationFormService } = require('../service/evaluationFormService');
const { CONSTANTS } = require('../constant/constant');
class EvaluationFormController {
  static async getEvaluationForm(req, res, next) {
    try {
      const { topic_id } = req.query;
      const {
        loggedUser: { id: user_id },
      } = req.headers;
      const result = await EvaluationFormService.getEvaluationForm(
        topic_id,
        user_id,
      );
      return responseHandler({
        response: res,
        code: 200,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async submitQuestion(req, res, next) {
    try {
      const {
        loggedUser: { id: user_id },
      } = req.headers;

      const result = await EvaluationFormService.submitQuestion({
        user_id,
        ...req.body,
      });
      return responseHandler({
        response: res,
        code: result.aanaStatus === CONSTANTS.AANA_STATUSES.SUCCESS || !result.aanaStatus ? 200 : 400,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { EvaluationFormController };

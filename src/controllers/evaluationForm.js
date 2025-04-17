const { responseHandler } = require('../utils/response');
const { EvaluationFormService } = require('../service/evaluationFormService');
class EvaluationFormController {
  static async submit(req, res, next) {
    try {
      const { level_id, lesson_id } = req.body;
      const {
        loggedUser: { id: user_id },
      } = req.headers;

      const result = await EvaluationFormService.submitEvaluationForm(
        user_id,
        level_id,
        lesson_id,
      );

      return responseHandler({
        response: res,
        code: 200,
        result
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getEvaluationForm(req, res, next) {
    try {
      const { topic_id, lesson_id } = req.query;
      const {
        loggedUser: { id: user_id },
      } = req.headers;
      const result = await EvaluationFormService.getEvaluationForm(
        topic_id,
        lesson_id,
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
        code: 200,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { EvaluationFormController };

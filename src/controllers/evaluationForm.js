const { responseHandler } = require('../utils/response');
const { EvaluationFormService } = require('../service/evaluationFormService');
class EvaluationFormController {
  static async submit(req, res, next) {
    try {
      const { tag_id, form } = req.body;
      const {
        loggedUser: { id: user_id },
      } = req.headers;

      const EvaulationFormObj = {
        tag_id,
        user_id,
        form,
        status: true,
        ce_credits_redeemed: 1,
        message: 'Credit submitted successfully',
        aana_response: {
          IsSubmissionSuccessful: false,
          Message: 'There were validation errors.',
          IsSubmissionValid: false,
          ValidationErrorMessages: {
            string: [
              'CE credits must be entered in between the course date 4/21/2018 to 4/25/2018.',
              'CE credits must be entered in between the class date 4/21/2018 to 4/25/2018.',
            ],
          },
        },
      };

      const result = await EvaluationFormService.create(EvaulationFormObj);

      return responseHandler({
        response: res,
        code: 200,
        result,
        message: 'Evaluation form submitted successfully',
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getEvaluationForm(req, res, next) {
    try {
      const { topic_id, lession_id } = req.query;
      const {
        loggedUser: { id: user_id },
      } = req.headers;
      const result = await EvaluationFormService.getEvaluationForm(
        topic_id,
        lession_id,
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

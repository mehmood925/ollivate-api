const { EvaulationFormDal } = require('../dal/evaluationForm');

class EvaluationFormService {
  static async getEvaluationForm(topic_id, lesson_id, user_id) {
    const result = await EvaulationFormDal.getEvaluationFormProgress(
      topic_id,
      user_id,
      lesson_id,
    );
    return result;
  }

  static async submitQuestion(data) {

    const result = await EvaulationFormDal.submitQuestion(data);

    return result;
  }
}

module.exports = { EvaluationFormService };

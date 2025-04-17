const { EvaulationFormDal } = require('../dal/evaluationForm');

class EvaluationFormService {
  static async submitEvaluationForm(user_id, level_id, lesson_id) {
    return EvaulationFormDal.submitEvaluationForm(user_id, level_id, lesson_id);
  }

  static async getEvaluationForm(topic_id, lesson_id, user_id) {
    const result = await EvaulationFormDal.getTagAndTagTagRel(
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

const { EvaulationFormDal } = require('../dal/evaluationForm');

class EvaluationFormService {
  static async create(EvaulationFormObj) {
    //Todo: integrate with AANA SubmitCeCredits API

    return EvaulationFormDal.create(EvaulationFormObj);
  }

  static async getEvaluationForm(topic_id, lession_id, user_id) {
    const result = await EvaulationFormDal.getTagAndTagTagRel(
      topic_id,user_id
    );
    return result;
  }
}

module.exports = { EvaluationFormService };

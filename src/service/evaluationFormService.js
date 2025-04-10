const { EvaulationFormDal } = require('../dal/evaluationForm');

class EvaluationFormService {
  static async create(EvaulationFormObj) {
    //Todo: integrate with AANA SubmitCeCredits API

    return EvaulationFormDal.create(EvaulationFormObj);
  }
}

module.exports = { EvaluationFormService };

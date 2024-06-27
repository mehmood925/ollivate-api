const { TagDal } = require('../dal/tag');
const { CONSTANTS } = require('../constant/constant');

class TagService {
  static async listDomains() {
    return TagDal.getAllByIndex('type', CONSTANTS.DOMAIN);
  }

  static async listDataByParentAndType(params) {
    return TagDal.getDataByParentAndType(params.parentId, params.type);
  }

  static async listQuestionsByLesson(lessonId) {
    const result = await TagDal.listQuestionsByLesson(lessonId);
    const questions = {};

    result.forEach((row) => {
      if (!questions[row.question_id]) {
        questions[row.question_id] = {
          questionId: row.question_id,
          questionTitle: row.question_title,
          metadataId: row.metadata_id,
          questionType: row.question_type,
          statement: row.statement,
          xpLinked: row.xp_linked,
          imageUrl: row.image_url,
          metadataStatus: row.metadata_status,
          hint: row.hint,
          rational: row.rational,
          options: [],
          answers: [],
        };
      }

      if (row.option_id) {
        questions[row.question_id].options.push({
          optionId: row.option_id,
          optionText: row.option_text,
        });
      }

      if (row.answer_id) {
        questions[row.question_id].answers.push({
          answerId: row.answer_id,
          answerOptionId: row.answer_option_id,
          answerText: row.answer_option_text,
        });
      }
    });

    return Object.values(questions);
  }
}

module.exports = { TagService };

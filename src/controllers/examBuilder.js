const { ExamBuilderService } = require('../service/examBuilder');
const { responseHandler } = require('../utils/response');

class ExamBuilderController {
  static async create(req, res, next) {
    try {
      const data = req.body;
      const user = req.headers.loggedUser;
      const result = await ExamBuilderService.createExam(data, user);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getExams(req, res, next) {
    try {
      const user = req.headers.loggedUser;
      const filters = {
        user_id: user.id,
        name: req.query.name || null,
        is_game_mode: req.query.is_game_mode || null,
        tag: req.query.tag || null,
        startDate: req.query.startDate || null,
        endDate: req.query.endDate || null,
        question_count: req.query.question_count || null,
        page: parseInt(req.query.page) || 1,  // Default to page 1
        pageSize: parseInt(req.query.pageSize) || 20,  // Default to 10 items per page
        sortBy: req.query.sortBy || 'created_at',  // Default to sorting by creation date
        sortOrder: req.query.sortOrder || 'DESC',  // Default to descending order
      };

      const result = await ExamBuilderService.getExams(filters);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteExam(req, res, next){
    try {

      const examId = req.params.id;
      const user = req.headers.loggedUser;
      const result = await ExamBuilderService.deleteExam(examId, user.id);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

 

  static async getExamById(req, res, next){
    try {

      const {examId} = req.params;
      const user = req.headers.loggedUser;
      const result = await ExamBuilderService.getExamById(examId, user.id);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

}

module.exports = { ExamBuilderController };
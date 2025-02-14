const { ExamService } = require('../service/exam');
const { responseHandler } = require('../utils/response');
const { createPagination } = require('../utils/common');

class ExamController {
  static async createExam(req, res, next) {
    try {
      const examId = await ExamService.createExam({
        data: req.body,
        user: req.headers.loggedUser,
      });
      const result = await ExamService.listQuestionsByExam({
        examId,
        userId: req.headers.loggedUser.id,
      });
      return responseHandler({
        response: res,
        result: {
          id: examId,
          data: result,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listExams(req, res, next) {
    try {
      const result = await ExamService.listExams({
        filters: req.body,
        userId: req.headers.loggedUser.id,
      });
      const pagination = createPagination(
        req.body.page,
        result.total_row_count,
        req.body.limit,
      );
      return responseHandler({
        response: res,
        result: {
          exams: result.rows,
          pagination,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getExamById(req, res, next) {
    try {
      const result = await ExamService.getExamById({
        examId: req.query.examId,
        userId: req.headers.loggedUser.id,
        page: req.query.page,
        limit: req.query.limit,
      });
      const pagination = createPagination(
        req.query.page,
        result.totalRows,
        req.query.limit,
      );
      delete result.totalRows;
      

      return responseHandler({
        response: res,
        result: {
          exam: result,
          pagination,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  static async examSummary(req, res, next) {
    try {
      const result = await ExamService.examSummary({
        examId: req.query.examId,
        userId: req.headers.loggedUser.id,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async retakeExam(req, res, next) {
    try {
      const examId = await ExamService.retakeExam({
        examId: req.body.examId,
        userId: req.headers.loggedUser.id,
      });
      const result = await ExamService.listQuestionsByExam({
        examId,
        userId: req.headers.loggedUser.id,
      });
      return responseHandler({
        response: res,
        result: {
          id: examId,
          data: result,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteExam(req, res, next) {
    try {
      const result = await ExamService.deleteExam({
        examId: req.query.examId,
        userId: req.headers.loggedUser.id,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listQuestionsByExam(req, res, next) {
    try {
      const result = await ExamService.listQuestionsByExam({
        examId: req.query.examId,
        userId: req.headers.loggedUser.id,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = { ExamController };

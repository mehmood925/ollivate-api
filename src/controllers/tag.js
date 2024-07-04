const { TagService } = require('../service/tag');
const { responseHandler } = require('../utils/response');

class TagController {
  static async listDomains(req, res, next) {
    try {
      const result = await TagService.listDomains();
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listDataByParentAndType(req, res, next) {
    try {
      const result = await TagService.listDataByParentAndType({
        parentId: req.query.parentId,
        type: req.query.type,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listQuestionsByLesson(req, res, next) {
    try {
      const result = await TagService.listQuestionsByLesson({
        lessonId: req.query.lessonId,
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

  static async listLevelsAndLessons(req, res, next) {
    try {
      const result = await TagService.listLevelsAndLessons({
        topicId: req.query.topicId,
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

module.exports = { TagController };

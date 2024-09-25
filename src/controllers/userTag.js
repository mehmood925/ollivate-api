const { UserTagService } = require('../service/userTag');
const { responseHandler } = require('../utils/response');

class UserTagController {
  static async saveUserTag(req, res, next) {
    try {
      const result = await UserTagService.saveUserTag({
        user: req.headers.loggedUser,
        data: req.body,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listCourseCatalog(req, res, next) {
    try {
      const result = await UserTagService.listCourseCatalog(
        req.headers.loggedUser,
      );
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async saveTopicStatus(req, res, next) {
    try {
      
      const result = await UserTagService.saveTopicStatus({
        data: req.body,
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

  static async listCatalogStats(req, res, next) {
    try {
      const result = await UserTagService.listCatalogStats({
        userId: req.headers.loggedUser.id,
        domainId: req.query.domainId,
        categoryId: req.query.categoryId,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async saveLevelStatus(req, res, next) {
    try {
      const result = await UserTagService.saveLevelStatus({
        userId: req.headers.loggedUser.id,
        levelId: req.body.levelId,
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

module.exports = { UserTagController };

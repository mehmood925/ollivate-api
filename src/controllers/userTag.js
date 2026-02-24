const { UserTagService } = require('../service/userTag');
const { responseHandler } = require('../utils/response');

class UserTagController {
 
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
}

module.exports = { UserTagController };

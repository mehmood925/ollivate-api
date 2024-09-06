const { CONSTANTS } = require('../constant/constant');
const { TagService } = require('../service/tag');
const { uploadData } = require('../utils/uploads/uploadFileAndInsertData');
const { responseHandler } = require('../utils/response');

class TagController {
  static async listDomains(req, res, next) {
    try {
      const result = await TagService.listDomains(req.headers.loggedUser);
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
        user: req.headers.loggedUser,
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
        user: req.headers.loggedUser,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async uploadFiles(req, res, next) {
    try {
      const createdAt = new Date();
      const lookupFilePath = req.files.lookupFile[0].path;
      const questionsFilePath = req.files.questionsFile[0].path;
      uploadData(lookupFilePath, questionsFilePath, createdAt);
      return responseHandler({
        response: res,
        message: CONSTANTS.UPLOAD_RESPONSE,
        result: { creationTime: createdAt },
      });
    } catch (error) {
      return next(error);
    }
  }

  static async createDomain(req, res, next) {
    try {
      const result = await TagService.createDomain(req);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listConsoleDomains(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.listConsoleDomains(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getDomainById(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.getDomainById({ id: req.query.id });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateDomain(req, res, next) {
    try {
      const result = await TagService.updateDomain(req);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async createCategory(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.createCategory(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listConsoleCategories(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.listConsoleCategories(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getFilterDropdownData(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.getFilterDropdownData({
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

  static async getCategoryById(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.getCategoryById({ id: req.query.id });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateCategory(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.updateCategory(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async createTopic(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.createTopic(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listConsoleTopics(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.listConsoleTopics(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getTopicById(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.getTopicById({ id: req.query.id });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateTopic(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.updateTopic(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listConsoleQuestions(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.listConsoleQuestions(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getQuestionsFilterDropdownData(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.getQuestionsFilterDropdownData();
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getQuestionById(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await TagService.getQuestionById({ id: req.query.id });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async createQuestion(req, res, next) {
    try {
      const result = await TagService.createQuestion(
        req.body,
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

  static async uploadQuestionIcon(req, res, next) {
    try {
      const result = await TagService.uploadQuestionIcon(req);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateQuestionIcon(req, res, next) {
    try {
      const result = await TagService.updateQuestionIcon(req);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateQuestion(req, res, next) {
    try {
      const result = await TagService.updateQuestion(
        req.body,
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

  static async listMapscreenHierarchy(req, res, next) {
    try {
      const result = await TagService.listMapscreenHierarchy({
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

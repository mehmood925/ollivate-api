const express = require('express');
const { TagController } = require('../controllers/tag');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

const tagRouter = express.Router();
tagRouter.get(
  '/listDomains',
  authMiddleware([CONSTANTS.USER]),
  TagController.listDomains,
);

tagRouter.get(
  '/listDataByParentAndType',
  authMiddleware([CONSTANTS.USER]),
  TagController.listDataByParentAndType,
);

tagRouter.get(
  '/listQuestionsByLesson',
  authMiddleware([CONSTANTS.USER]),
  TagController.listQuestionsByLesson,
);

tagRouter.get(
  '/listLevelsAndLessons',
  authMiddleware([CONSTANTS.USER]),
  TagController.listLevelsAndLessons,
);

module.exports = tagRouter;

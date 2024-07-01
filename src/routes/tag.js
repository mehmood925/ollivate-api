const express = require('express');
const { TagController } = require('../controllers/tag');
const { authMiddleware } = require('../middleware/auth');

const tagRouter = express.Router();
tagRouter.get('/listDomains', authMiddleware, TagController.listDomains);

tagRouter.get(
  '/listDataByParentAndType',
  authMiddleware,
  TagController.listDataByParentAndType,
);

tagRouter.get(
  '/listQuestionsByLesson',
  authMiddleware,
  TagController.listQuestionsByLesson,
);

tagRouter.get(
  '/listLevelsAndLessons',
  authMiddleware,
  TagController.listLevelsAndLessons,
);

module.exports = tagRouter;

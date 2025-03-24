const express = require('express');
const multer = require('multer');
const { TagController } = require('../controllers/tag');
const validationMiddleware = require('../middleware/validation');
const tagValidations = require('../validations/tag');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const { uploads } = require('../utils/s3BucketConfig');

const tagRouter = express.Router();

tagRouter.get(
  '/listQuestionsByLesson',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  TagController.listQuestionsByLesson,
);

tagRouter.get(
  '/userStats',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  TagController.userStats,
);

tagRouter.post(
  '/admin/createDomain',
  authMiddleware([CONSTANTS.ADMIN]),
  uploads.single('file'),
  TagController.createDomain,
);

tagRouter.get(
  '/admin/listDomains',
  authMiddleware([CONSTANTS.ADMIN, CONSTANTS.ROLE_SRNA]),
  TagController.listDomains,
);

tagRouter.get(
  '/admin/listDataByParentAndType',
  authMiddleware([CONSTANTS.ADMIN, CONSTANTS.ROLE_SRNA]),
  validationMiddleware(tagValidations.listDataByParentAndType, isGet = true),
  TagController.listDataByParentAndType,
);

tagRouter.post(
  '/admin/listConsoleDomains',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.listConsoleDomains),
  TagController.listConsoleDomains,
);

tagRouter.post(
  '/admin/updateDomain',
  authMiddleware([CONSTANTS.ADMIN]),
  uploads.single('file'),
  TagController.updateDomain,
);

tagRouter.post(
  '/admin/createCategory',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.createCategory),
  TagController.createCategory,
);

tagRouter.post(
  '/admin/listConsoleCategories',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.listConsoleCategories),
  TagController.listConsoleCategories,
);

tagRouter.get(
  '/admin/getFilterDropdownData',
  authMiddleware([CONSTANTS.ADMIN]),
  TagController.getFilterDropdownData,
);

tagRouter.post(
  '/admin/updateCategory',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.updateCategory),
  TagController.updateCategory,
);

tagRouter.post(
  '/admin/createTopic',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.createTopic),
  TagController.createTopic,
);

tagRouter.post(
  '/admin/listConsoleTopics',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.listConsoleTopics),
  TagController.listConsoleTopics,
);

tagRouter.get(
  '/admin/getTopicById',
  authMiddleware([CONSTANTS.ADMIN]),
  TagController.getTopicById,
);

tagRouter.post(
  '/admin/updateTopic',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.updateTopic),
  TagController.updateTopic,
);

tagRouter.post(
  '/admin/listConsoleQuestions',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.listConsoleQuestions),
  TagController.listConsoleQuestions,
);

tagRouter.get(
  '/admin/getQuestionsFilterDropDownData',
  authMiddleware([CONSTANTS.ADMIN]),
  TagController.getQuestionsFilterDropdownData,
);

tagRouter.get(
  '/admin/getQuestionById',
  authMiddleware([CONSTANTS.ADMIN]),
  TagController.getQuestionById,
);

tagRouter.post(
  '/admin/createQuestion',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.createQuestion),
  TagController.createQuestion,
);

tagRouter.post(
  '/admin/uploadQuestionIcon',
  authMiddleware([CONSTANTS.ADMIN]),
  uploads.single('file'),
  TagController.uploadQuestionIcon,
);

tagRouter.post(
  '/admin/updateQuestionIcon',
  authMiddleware([CONSTANTS.ADMIN]),
  uploads.single('file'),
  validationMiddleware(tagValidations.updateQuestionIcon),
  TagController.updateQuestionIcon,
);

tagRouter.post(
  '/admin/listFlaggedQuestions',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.listFlaggedQuestions),
  TagController.listFlaggedQuestions,
);

tagRouter.post(
  '/admin/updateQuestion',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.updateQuestion),
  TagController.updateQuestion,
);

tagRouter.get(
  '/listMapscreenHierarchy',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  TagController.listMapscreenHierarchy,
);

tagRouter.get(
  '/listMapscreenHierarchyByDomain',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  TagController.listMapscreenHierarchy,
);

tagRouter.patch(
  '/:id/report',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(tagValidations.reportQuestion),
  TagController.reportQuestion,
);

tagRouter.get(
  '/listReviewQuestionsByLevel',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  TagController.listReviewQuestionsByLevel,
);

tagRouter.get(
  '/tutorial',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(tagValidations.tutorial, true),
  TagController.tutorial,
);

tagRouter.post(
  '/tutorial',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(tagValidations.saveTutorialProgress),
  TagController.saveTutorialProgress,
);

module.exports = tagRouter;

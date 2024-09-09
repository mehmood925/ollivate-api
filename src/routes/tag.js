const express = require('express');
const multer = require('multer');
const { TagController } = require('../controllers/tag');
const validationMiddleware = require('../middleware/validation');
const tagValidations = require('../validations/tag');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const {
  fileExtensionValidation,
} = require('../middleware/fileExtensionValidation');
const { uploads } = require('../utils/s3BucketConfig');

const tagRouter = express.Router();
const upload = multer({ dest: 'uploads/' });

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

tagRouter.post(
  '/uploadMetaData',
  upload.fields([
    { name: 'lookupFile', maxCount: 1 },
    { name: 'questionsFile', maxCount: 1 },
  ]),
  authMiddleware([CONSTANTS.ADMIN]),
  fileExtensionValidation,
  TagController.uploadFiles,
);

tagRouter.post(
  '/admin/createDomain',
  authMiddleware([CONSTANTS.ADMIN]),
  uploads.single('file'),
  TagController.createDomain,
);

tagRouter.post(
  '/admin/listConsoleDomains',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.listConsoleDomains),
  TagController.listConsoleDomains,
);

tagRouter.get(
  '/admin/getDomainById',
  authMiddleware([CONSTANTS.ADMIN]),
  TagController.getDomainById,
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

tagRouter.get(
  '/admin/getCategoryById',
  authMiddleware([CONSTANTS.ADMIN]),
  TagController.getCategoryById,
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
  TagController.updateQuestionIcon,
);

tagRouter.get(
  '/admin/listDomains',
  authMiddleware([CONSTANTS.ADMIN]),
  TagController.listDomains,
);

tagRouter.get(
  '/admin/listDataByParentAndType',
  authMiddleware([CONSTANTS.ADMIN]),
  TagController.listDataByParentAndType,
);

tagRouter.post(
  '/admin/updateQuestion',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.updateQuestion),
  TagController.updateQuestion,
);

tagRouter.get(
  '/listMapscreenHierarchy',
  authMiddleware([CONSTANTS.USER]),
  TagController.listMapscreenHierarchy,
);

module.exports = tagRouter;

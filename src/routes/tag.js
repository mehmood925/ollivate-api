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
  '/tagReport',
  //authMiddleware('questions-by-lesson'),
  TagController.tagReport,
);

tagRouter.get(
  '/listQuestionsByLesson',
  authMiddleware('questions-by-lesson'),
  TagController.listQuestionsByLesson,
);

tagRouter.get(
  '/userStats',
  authMiddleware('user-stats'),
  TagController.userStats,
);

tagRouter.post(
  '/admin/createDomain',
  authMiddleware('create-domain'),
  uploads.single('file'),
  TagController.createDomain,
);

tagRouter.get(
  '/admin/listByType',
  authMiddleware('list-by-type'),
  validationMiddleware(tagValidations.listByType, isGet = true),
  TagController.listByType,
);

tagRouter.get(
  '/admin/listDataByParentAndType',
  authMiddleware('list-data-by-parent-type'),
  validationMiddleware(tagValidations.listDataByParentAndType, isGet = true),
  TagController.listDataByParentAndType,
);

tagRouter.post(
  '/admin/listConsoleDomains',
  authMiddleware('list-console-domains'),
  validationMiddleware(tagValidations.listConsoleDomains),
  TagController.listConsoleDomains,
);

tagRouter.post(
  '/admin/updateDomain',
  authMiddleware('update-domain'),
  uploads.single('file'),
  TagController.updateDomain,
);

tagRouter.post(
  '/admin/createCategory',
  authMiddleware('create-category'),
  validationMiddleware(tagValidations.createCategory),
  TagController.createCategory,
);

tagRouter.post(
  '/admin/listConsoleCategories',
  authMiddleware('list-console-category'),
  validationMiddleware(tagValidations.listConsoleCategories),
  TagController.listConsoleCategories,
);

tagRouter.get(
  '/admin/getFilterDropdownData',
  authMiddleware('get-filter-dropdown-data'),
  TagController.getFilterDropdownData,
);

tagRouter.post(
  '/admin/updateCategory',
  authMiddleware('update-category'),
  validationMiddleware(tagValidations.updateCategory),
  TagController.updateCategory,
);


tagRouter.post(
  '/admin/createTopic',

  uploads.fields([
    { name: 'horizontal_pdf', maxCount: 1 },
    { name: 'vertical_pdf', maxCount: 1 },
  ]),
  authMiddleware('create-topic'),
  validationMiddleware(tagValidations.createTopic),
  TagController.createTopic
);



tagRouter.post(
  '/admin/listConsoleTopics',
  authMiddleware('list-console-topic'),
  validationMiddleware(tagValidations.listConsoleTopics),
  TagController.listConsoleTopics,
);

tagRouter.get(
  '/admin/getTopicById',
  authMiddleware('get-topic-by-id'),
  TagController.getTopicById,
);

tagRouter.post(
  '/admin/updateTopic',
  uploads.fields([
    { name: 'horizontal_pdf', maxCount: 1 },
    { name: 'vertical_pdf', maxCount: 1 },
  ]),
  authMiddleware('update-topic'),
  validationMiddleware(tagValidations.updateTopic),
  TagController.updateTopic,
);


tagRouter.post(
  '/admin/listConsoleQuestions',
  authMiddleware('list-console-questions'),
  validationMiddleware(tagValidations.listConsoleQuestions),
  TagController.listConsoleQuestions,
);

tagRouter.get(
  '/admin/getQuestionsFilterDropDownData',
  authMiddleware('get-question-filter-dropdown-data'),
  TagController.getQuestionsFilterDropdownData,
);

tagRouter.get(
  '/admin/getQuestionById',
  authMiddleware('get-question-by-id'),
  validationMiddleware(tagValidations.getQuestionById),
  TagController.getQuestionById,
);

tagRouter.post(
  '/admin/createQuestion',
  authMiddleware('create-question'),
  uploads.fields([
    { name: 'icon' },
    { name: 'hintUrl' },
    { name: 'rationaleUrl' }
  ]),
  validationMiddleware(tagValidations.createQuestion),
  TagController.createQuestion,
);

tagRouter.post(
  '/admin/uploadQuestionIcon',
  authMiddleware('upload-question-icon'),
  uploads.single('file'),
  validationMiddleware(tagValidations.uploadQuestionIcon),
  TagController.uploadQuestionIcon,
);

tagRouter.post(
  '/admin/updateQuestionIcon',
  authMiddleware('update-question-icon'),
  uploads.single('file'),
  validationMiddleware(tagValidations.updateQuestionIcon),
  TagController.updateQuestionIcon,
);

tagRouter.post(
  '/admin/listFlaggedQuestions',
  authMiddleware('list-flagged-questions'),
  validationMiddleware(tagValidations.listFlaggedQuestions),
  TagController.listFlaggedQuestions,
);

tagRouter.post(
  '/admin/updateQuestion',
  authMiddleware('update-question'),
  uploads.fields([
    { name: 'icon' },
    { name: 'hintUrl' },
    { name: 'rationaleUrl' }
  ]),
  validationMiddleware(tagValidations.updateQuestion),
  TagController.updateQuestion,
);

tagRouter.get(
  '/listMapscreenHierarchy',
  authMiddleware("list-mapscreen"),
  TagController.listMapscreenHierarchy,
);

tagRouter.get(
  '/listMapscreenHierarchyByDomain',
  authMiddleware('list-mapscreen-by-domain'),
  TagController.listMapscreenHierarchy,
);

tagRouter.patch(
  '/:id/report',
  authMiddleware('report-question'),
  validationMiddleware(tagValidations.reportQuestion),
  TagController.reportQuestion,
);

tagRouter.get(
  '/listReviewQuestionsByLevel',
  authMiddleware('list-review-questions-by-level'),
  TagController.listReviewQuestionsByLevel,
);

tagRouter.get(
  '/tutorial',
  authMiddleware('tutorial:list'),
  validationMiddleware(tagValidations.tutorial, true),
  TagController.tutorial,
);

tagRouter.post(
  '/tutorial',
  authMiddleware('tutorial:save_progress'),
  validationMiddleware(tagValidations.saveTutorialProgress),
  TagController.saveTutorialProgress,
);

tagRouter.delete(
  '/admin/deleteQuestionIcon',
  authMiddleware('delete-question-icon'),
  validationMiddleware(tagValidations.deleteQuestionIcon, true),
  TagController.deleteQuestionIcon,
);

tagRouter.get(
  '/redoByLevel',
  authMiddleware('get-redo-by-level'),
  TagController.getRedoLesson,
);

tagRouter.get(
  '/reviewSpacedRepetitionQuestions',
  authMiddleware('review-spaced-repetition-questions'),
  TagController.reviewSpacedRepetitionQuestions,
);

tagRouter.post(
  '/admin/duplicateQuestion',
  authMiddleware('duplicate-question'),
  validationMiddleware(tagValidations.duplicateQuestion),
  TagController.duplicateQuestion,
);

tagRouter.put(
  '/admin/duplicateQuestion',
  authMiddleware('update-duplicate-question'),
  uploads.fields([
    { name: 'icon' },
    { name: 'hintUrl' },
    { name: 'rationaleUrl' }
  ]),
  validationMiddleware(tagValidations.updateDuplicateQuestion),
  TagController.updateDuplicateQuestion,
);

tagRouter.get(
  '/admin/questions',
  authMiddleware('get-questions'),
  validationMiddleware(tagValidations.getQuestions, isGet=true),
  TagController.getQuestions,
);

module.exports = tagRouter;

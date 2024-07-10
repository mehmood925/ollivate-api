const express = require('express');
const multer = require('multer');
const { TagController } = require('../controllers/tag');
const { authMiddleware } = require('../middleware/auth');
const validationMiddleware = require('../middleware/validation');
const { CONSTANTS } = require('../constant/constant');
const {
  fileExtensionValidation,
} = require('../middleware/fileExtensionValidation');
const { uploads } = require('../utils/s3BucketConfig');
const tagValidations = require('../validations/tag');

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
  '/admin/uploadToBucket',
  authMiddleware([CONSTANTS.ADMIN]),
  uploads.single('file'),
  TagController.uploadDomainIcon,
);


tagRouter.post(
  '/admin/createDomain',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(tagValidations.createDomain),
  TagController.createDomain,
);


module.exports = tagRouter;

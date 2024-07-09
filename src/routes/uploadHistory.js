const express = require('express');
const { UploadHistoryController } = require('../controllers/uploadHistory');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

const uploadHistoryRouter = express.Router();
uploadHistoryRouter.get(
  '/fetchFileProgress',
  authMiddleware([CONSTANTS.ADMIN]),
  UploadHistoryController.fetchFileProgress,
);

module.exports = uploadHistoryRouter;

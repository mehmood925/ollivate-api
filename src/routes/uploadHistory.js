const express = require('express');
const { UploadHistoryController } = require('../controllers/uploadHistory');
const { authMiddleware } = require('../middleware/auth');

const uploadHistoryRouter = express.Router();
uploadHistoryRouter.get(
  '/fetchFileProgress',
  // authMiddleware,
  UploadHistoryController.fetchFileProgress,
);

module.exports = uploadHistoryRouter;

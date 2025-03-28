const express = require('express');
const { PackagesController } = require('../controllers/packages');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const packagesRouter = express.Router();

packagesRouter.get(
  '/list-package',
  PackagesController.listPackages);

packagesRouter.post('/buy-package',
   PackagesController.buyCoins);


module.exports = packagesRouter;

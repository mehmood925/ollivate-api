const express = require('express');
const { PackagesController } = require('../controllers/packages');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const packagesRouter = express.Router();
const validationMiddleware = require('../middleware/validation');
const packageValidations = require('../validations/package');

packagesRouter.get(
  '/list-package',
  authMiddleware('package:list'),
  PackagesController.listPackages,
);

packagesRouter.post(
  '/buy-package',
  authMiddleware('package:buy'),
  validationMiddleware(packageValidations.createPackageSchema),
  PackagesController.buyCoins,
);

packagesRouter.post(
  '/buy-credits',
  authMiddleware('package:buy'),
  PackagesController.buyCredits,
);

module.exports = packagesRouter;
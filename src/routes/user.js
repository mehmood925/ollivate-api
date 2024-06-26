const express = require('express');
const { UserController } = require('../controllers/user');
const validationMiddleware = require('../middleware/validation');
const userValidations = require('../validations/user');
const { authMiddleware } = require('../middleware/auth');

const adminRouter = express.Router();
adminRouter.post(
  '/register',
  validationMiddleware(userValidations.register),
  UserController.register,
);
adminRouter.post(
  '/login',
  validationMiddleware(userValidations.login),
  UserController.login,
);
adminRouter.post('/verifyEmail', UserController.verifyEmail);
adminRouter.post('/resendCode', UserController.resendCode);
adminRouter.post('/logout', authMiddleware, UserController.logout);
adminRouter.get('/getProfile', authMiddleware, UserController.getProfile);
adminRouter.patch(
  '/updateProfile',
  authMiddleware,
  validationMiddleware(userValidations.updateProfile),
  UserController.updateProfile,
);
adminRouter.patch(
  '/updatePassword',
  authMiddleware,
  validationMiddleware(userValidations.updatePassword),
  UserController.updatePassword,
);
adminRouter.post(
  '/forgetPassword',
  validationMiddleware(userValidations.forgetPassword),
  UserController.forgetPassword,
);
adminRouter.post(
  '/verifyForgetPasswordCode',
  validationMiddleware(userValidations.verifyForgetPasswordCode),
  UserController.verifyForgetPasswordCode,
);
adminRouter.post(
  '/resetPassword',
  validationMiddleware(userValidations.resetPassword),
  UserController.resetPassword,
);
adminRouter.get('/redis', UserController.redis);
module.exports = adminRouter;

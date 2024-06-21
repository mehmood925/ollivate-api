const express = require('express');
const adminRouter = express.Router();
const { UserController } = require('../controllers/user');
const validationMiddleware = require('../middleware/validation');
const userValidations = require('../validations/user');
const { authMiddleware } = require('../middleware/auth');

adminRouter.post(
  '/register',
  validationMiddleware(userValidations.register),
  UserController.register
);
adminRouter.post(
  '/login',
  validationMiddleware(userValidations.login),
  UserController.login
);
adminRouter.post('/logout', authMiddleware, UserController.logout);
adminRouter.get('/getProfile', authMiddleware, UserController.getProfile);
adminRouter.patch(
  '/updateProfile',
  authMiddleware,
  validationMiddleware(userValidations.updateProfile),
  UserController.updateProfile
);
adminRouter.get('/verifyResetPasswordToken', UserController.verifyToken);
adminRouter.patch(
  '/updatePassword',
  authMiddleware,
  validationMiddleware(userValidations.updatePassword),
  UserController.updatePassword
);
adminRouter.post(
  '/forgetPassword',
  validationMiddleware(userValidations.forgetPassword),
  UserController.forgetPassword
);
adminRouter.post(
  '/verifyForgetPasswordCode',
  validationMiddleware(userValidations.verifyForgetPasswordCode),
  UserController.verifyForgetPasswordCode
);
adminRouter.post(
  '/resetPassword',
  validationMiddleware(userValidations.resetPassword),
  UserController.resetPassword
);
adminRouter.post('/verifyEmail', UserController.verifyEmail);
adminRouter.post('/resendCode', UserController.resendCode);
module.exports = adminRouter;

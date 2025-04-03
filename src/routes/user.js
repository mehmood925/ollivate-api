const express = require('express');
const { UserController } = require('../controllers/user');
const validationMiddleware = require('../middleware/validation');
const userValidations = require('../validations/user');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const AnaCreditController = require('../controllers/ana');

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
adminRouter.post(
  '/verifyEmail',
  validationMiddleware(userValidations.verifyEmail, (isGet = true)),
  UserController.verifyEmail,
);
adminRouter.post('/resendCode', UserController.resendCode);
adminRouter.post(
  '/logout',
  authMiddleware('logout'),
  UserController.logout,
);
adminRouter.get(
  '/getProfile',
  authMiddleware('get-profile'),
  UserController.getProfile,
);
adminRouter.patch(
  '/updateProfile',
  authMiddleware('update-profile'),
  validationMiddleware(userValidations.updateProfile),
  UserController.updateProfile,
);
adminRouter.patch(
  '/updatePassword',
  authMiddleware('update-password'),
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

adminRouter.post(
  '/admin/login',
  validationMiddleware(userValidations.login),
  UserController.adminLogin,
);

adminRouter.post(
  '/admin/logout',
  authMiddleware('admin-logout'),
  UserController.logout,
);

adminRouter.get(
  '/admin/listFilterDropDownData',
  authMiddleware('admin-list-filter-dropdown-data'),
  UserController.listFilterDropDownData,
);

adminRouter.post(
  '/admin/listConsoleUsers',
  authMiddleware('admin-list-console-user'),
  validationMiddleware(userValidations.listConsoleUsers),
  UserController.listConsoleUsers,
);

adminRouter.post(
  '/admin/updateUser',
  authMiddleware('update-user'),
  validationMiddleware(userValidations.updateUser),
  UserController.updateUser,
);
adminRouter.post(
  '/admin/AanaMember',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(userValidations.validateAanaMember),
  AnaCreditController.verfiyAanaMember,
);
adminRouter.post(
  '/admin/submitReport',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(userValidations.submitCeCredits),
  AnaCreditController.submitReport,
);

adminRouter.get(
  '/activeQuests',
  authMiddleware('active-quests'),
  UserController.activeQuests,
);

adminRouter.post(
  '/assignRewards',
  authMiddleware('assign-rewards'),
  validationMiddleware(userValidations.assignRewards),
  UserController.assignRewards,
);

adminRouter.delete(
  '/',
  authMiddleware('user:delete'),
  UserController.deleteUser,
);

module.exports = adminRouter;

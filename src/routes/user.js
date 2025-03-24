const express = require('express');
const { UserController } = require('../controllers/user');
const validationMiddleware = require('../middleware/validation');
const userValidations = require('../validations/user');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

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
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  UserController.logout,
);
adminRouter.get(
  '/getProfile',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  UserController.getProfile,
);
adminRouter.patch(
  '/updateProfile',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(userValidations.updateProfile),
  UserController.updateProfile,
);
adminRouter.patch(
  '/updatePassword',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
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
  authMiddleware([CONSTANTS.ADMIN]),
  UserController.logout,
);

adminRouter.get(
  '/admin/listFilterDropDownData',
  authMiddleware([CONSTANTS.ADMIN]),
  UserController.listFilterDropDownData,
);

adminRouter.post(
  '/admin/listConsoleUsers',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(userValidations.listConsoleUsers),
  UserController.listConsoleUsers,
);

adminRouter.post(
  '/admin/updateUser',
  authMiddleware([CONSTANTS.ADMIN]),
  validationMiddleware(userValidations.updateUser),
  UserController.updateUser,
);

adminRouter.get(
  '/activeQuests',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  UserController.activeQuests,
);

adminRouter.post(
  '/assignRewards',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(userValidations.assignRewards),
  UserController.assignRewards,
);

adminRouter.delete(
  '/',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  UserController.deleteUser,
);

module.exports = adminRouter;

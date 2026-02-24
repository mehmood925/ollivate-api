const express = require('express');
const { UserController } = require('../controllers/user');
const validationMiddleware = require('../middleware/validation');
const userValidations = require('../validations/user');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');

const userRouter = express.Router();
userRouter.post(
  '/register',
  validationMiddleware(userValidations.register),
  UserController.register,
);
userRouter.post(
  '/login',
  validationMiddleware(userValidations.login),
  UserController.login,
);
userRouter.post(
  '/verifyEmail',
  validationMiddleware(userValidations.verifyEmail, (isGet = true)),
  UserController.verifyEmail,
);
userRouter.post('/resendCode', UserController.resendCode);
userRouter.post(
  '/logout',
  authMiddleware('logout'),
  UserController.logout,
);
userRouter.get(
  '/getProfile',
  authMiddleware('get-profile'),
  UserController.getProfile,
);
userRouter.patch(
  '/updateProfile',
  authMiddleware('update-profile'),
  validationMiddleware(userValidations.updateProfile),
  UserController.updateProfile,
);
userRouter.patch(
  '/updatePassword',
  authMiddleware('update-password'),
  validationMiddleware(userValidations.updatePassword),
  UserController.updatePassword,
);
userRouter.post(
  '/forgetPassword',
  validationMiddleware(userValidations.forgetPassword),
  UserController.forgetPassword,
);
userRouter.post(
  '/verifyForgetPasswordCode',
  validationMiddleware(userValidations.verifyForgetPasswordCode),
  UserController.verifyForgetPasswordCode,
);
userRouter.post(
  '/resetPassword',
  validationMiddleware(userValidations.resetPassword),
  UserController.resetPassword,
);

userRouter.post(
  '/admin/login',
  validationMiddleware(userValidations.login),
  UserController.adminLogin,
);

userRouter.post(
  '/admin/logout',
  authMiddleware('admin-logout'),
  UserController.logout,
);

userRouter.get(
  '/admin/listFilterDropDownData',
  authMiddleware('admin-list-filter-dropdown-data'),
  // validationMiddleware(userValidations.listFilterDropDownData, (isGet = true)),
  UserController.listFilterDropDownData,
);

userRouter.post(
  '/admin/listConsoleUsers',
  authMiddleware('admin-list-console-user'),
  validationMiddleware(userValidations.listConsoleUsers),
  UserController.listConsoleUsers,
);

userRouter.post(
  '/admin/exportCSVUsers',
  authMiddleware('admin-export-console-user'),
  validationMiddleware(userValidations.exportConsoleUsers),
  UserController.exportConsoleVUsersCsv
);

userRouter.post(
  '/admin/updateUser',
  authMiddleware('update-user'),
  validationMiddleware(userValidations.updateUser),
  UserController.updateUser,
);

userRouter.get(
  '/activeQuests',
  authMiddleware('active-quests'),
  UserController.activeQuests,
);

userRouter.post(
  '/assignRewards',
  authMiddleware('assign-rewards'),
  validationMiddleware(userValidations.assignRewards),
  UserController.assignRewards,
);

userRouter.delete(
  '/',
  authMiddleware('user:delete'),
  UserController.deleteUser,
);

userRouter.get(
  '/progress',
  authMiddleware('user:progress'),
  validationMiddleware(userValidations.userProgress, true),
  UserController.userProgress,
);

userRouter.post(
  '/updateFcmToken',
  authMiddleware('update-fcmToken'),
  validationMiddleware(userValidations.updateFcmToken),
  UserController.updateFcmToken,
);

userRouter.post(
  '/userFreeTrial',
  authMiddleware('user-free-trial'),
  UserController.userFreeTrial,
)

module.exports = userRouter;

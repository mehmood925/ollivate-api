const express = require('express');
const validationMiddleware = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const userNotesValidations = require('../validations/userNotes');
const { UserNotesController } = require('../controllers/userNotes');

const userNotesRouter = express.Router();
userNotesRouter.post(
  '/',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(userNotesValidations.saveUserNotes),
  UserNotesController.saveUserNotes,
);

userNotesRouter.patch(
    '/:id',
    authMiddleware([CONSTANTS.USER]),
    validationMiddleware(userNotesValidations.updateUserNotes),
    UserNotesController.updateUserNotes,
);

userNotesRouter.delete(
    '/:id',
    authMiddleware([CONSTANTS.USER]),
    UserNotesController.deleteUserNotes,
);

userNotesRouter.get(
    '/',
    authMiddleware([CONSTANTS.USER]),
    validationMiddleware(userNotesValidations.getAllUserNotes, true),
    UserNotesController.getAllUserNotes,
);
module.exports = userNotesRouter;

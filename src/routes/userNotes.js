const express = require('express');
const validationMiddleware = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const userNotesValidations = require('../validations/userNotes');
const { UserNotesController } = require('../controllers/userNotes');

const router = express.Router();
router.post(
  '/',
  authMiddleware([CONSTANTS.USER]),
  validationMiddleware(userNotesValidations.saveUserNotes),
  UserNotesController.saveUserNotes,
);

router.patch(
    '/:id',
    authMiddleware([CONSTANTS.USER]),
    validationMiddleware(userNotesValidations.updateUserNotes),
    UserNotesController.updateUserNotes,
);

router.delete(
    '/:id',
    authMiddleware([CONSTANTS.USER]),
    UserNotesController.deleteUserNotes,
);

router.get(
    '/',
    authMiddleware([CONSTANTS.USER]),
    validationMiddleware(userNotesValidations.getAllUserNotes, true),
    UserNotesController.getAllUserNotes,
);
module.exports = router;

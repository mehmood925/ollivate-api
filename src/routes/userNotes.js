const express = require('express');
const validationMiddleware = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const userNotesValidations = require('../validations/userNotes');
const { UserNotesController } = require('../controllers/userNotes');

const router = express.Router();
router.post(
  '/',
  authMiddleware('add-note-in-question'),
  validationMiddleware(userNotesValidations.saveUserNotes),
  UserNotesController.saveUserNotes,
);

router.patch(
    '/:id',
    authMiddleware('user_note:update'),
    validationMiddleware(userNotesValidations.updateUserNotes),
    UserNotesController.updateUserNotes,
);

router.delete(
    '/:id',
    authMiddleware('delete-user-note'),
    UserNotesController.deleteUserNotes,
);

router.get(
    '/',
    authMiddleware('list-user-note'),
    validationMiddleware(userNotesValidations.getAllUserNotes, true),
    UserNotesController.getAllUserNotes,
);
module.exports = router;

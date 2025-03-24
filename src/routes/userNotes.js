const express = require('express');
const validationMiddleware = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const { CONSTANTS } = require('../constant/constant');
const userNotesValidations = require('../validations/userNotes');
const { UserNotesController } = require('../controllers/userNotes');

const router = express.Router();
router.post(
  '/',
  authMiddleware([CONSTANTS.ROLE_SRNA]),
  validationMiddleware(userNotesValidations.saveUserNotes),
  UserNotesController.saveUserNotes,
);

router.patch(
    '/:id',
    authMiddleware([CONSTANTS.ROLE_SRNA]),
    validationMiddleware(userNotesValidations.updateUserNotes),
    UserNotesController.updateUserNotes,
);

router.delete(
    '/:id',
    authMiddleware([CONSTANTS.ROLE_SRNA]),
    UserNotesController.deleteUserNotes,
);

router.get(
    '/',
    authMiddleware([CONSTANTS.ROLE_SRNA]),
    validationMiddleware(userNotesValidations.getAllUserNotes, true),
    UserNotesController.getAllUserNotes,
);
module.exports = router;

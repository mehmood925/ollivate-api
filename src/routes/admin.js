const express = require('express');
const { AdminController } = require('../controllers/admin');
const validationMiddleware = require('../middleware/validation');
const adminValidations = require('../validations/admin');

const router = express.Router();
router.post(
  '/login',
  validationMiddleware(adminValidations.login),
  AdminController.login,
);

module.exports = router;

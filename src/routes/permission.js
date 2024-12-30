const express = require('express')
const { authMiddleware } = require('../middleware/auth')
const { CONSTANTS } = require('../constant/constant')
const validationMiddleware = require('../middleware/validation')
const { 
    addPermission, 
    getPermissionById, 
    getPermission, 
    updatePermission } = require('../validations/permission')
const { PermissionController } = require('../controllers/permission')
const router = express.Router()

router.post('/add-permission', 
    // authMiddleware([CONSTANTS.ADMIN]),
    validationMiddleware(addPermission),
    PermissionController.addPermission
)

router.get('/list-permission',
    // authMiddleware([CONSTANTS.ADMIN, CONSTANTS.USER]),
    validationMiddleware(getPermission, true),
    PermissionController.getPermission 
)

router.get('/:id', 
    // authMiddleware([CONSTANTS.ADMIN, CONSTANTS.USER]),
    validationMiddleware(getPermissionById, true),
    PermissionController.getPermissionById
)

router.patch('/:id', 
    // authMiddleware([CONSTANTS.ADMIN]),
    validationMiddleware(updatePermission),
    PermissionController.updatePermission
)

router.delete('/:id', 
    // authMiddleware([CONSTANTS.ADMIN]),
    PermissionController.deletePermission
)

module.exports = router
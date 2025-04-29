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

router.post('/', 
    authMiddleware('add-permission'),
    validationMiddleware(addPermission),
    PermissionController.addPermission
)

router.get('/',
    authMiddleware('list-permission'),
    validationMiddleware(getPermission, true),
    PermissionController.getPermission 
)

router.get('/:id', 
    authMiddleware('get-permission'),
    validationMiddleware(getPermissionById, true),
    PermissionController.getPermissionById
)

router.patch('/:id', 
    authMiddleware('update-permission'),
    validationMiddleware(updatePermission),
    PermissionController.updatePermission
)

router.delete('/:id', 
    authMiddleware('delete-permission'),
    PermissionController.deletePermission
)

module.exports = router
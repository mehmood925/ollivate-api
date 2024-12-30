const express = require('express')
const { authMiddleware } = require('../middleware/auth')
const { CONSTANTS } = require('../constant/constant')
const validationMiddleware = require('../middleware/validation')
const { 
    addRole, 
    getRoleById, 
    listRole, 
    updateRole } = require('../validations/role')
const { RoleController } = require('../controllers/role')
const router = express.Router()

router.post('/', 
    // authMiddleware([CONSTANTS.ADMIN]),
    validationMiddleware(addRole),
    RoleController.addRole
)

router.get('/',
    // authMiddleware([CONSTANTS.ADMIN, CONSTANTS.USER]),
    validationMiddleware(listRole, true),
    RoleController.listRole 
)

router.get('/:id', 
    // authMiddleware([CONSTANTS.ADMIN, CONSTANTS.USER]),
    validationMiddleware(getRoleById, true),
    RoleController.getRoleById
)

router.patch('/:id', 
    // authMiddleware([CONSTANTS.ADMIN]),
    validationMiddleware(updateRole),
    RoleController.updateRole
)

router.delete('/:id', 
    // authMiddleware([CONSTANTS.ADMIN]),
    RoleController.deleteRole
)

module.exports = router
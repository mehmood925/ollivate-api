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
    authMiddleware('role:add'),
    validationMiddleware(addRole),
    RoleController.addRole
)

router.get('/',
    // authMiddleware([CONSTANTS.ADMIN, CONSTANTS.ROLE_SRNA]),
    validationMiddleware(listRole, true),
    RoleController.listRole 
)

router.get('/:id', 
    authMiddleware('role:single'),
    validationMiddleware(getRoleById, true),
    RoleController.getRoleById
)

router.patch('/:id', 
    authMiddleware('role:update'),
    validationMiddleware(updateRole),
    RoleController.updateRole
)

router.delete('/:id', 
    authMiddleware('role:delete'),
    RoleController.deleteRole
)

module.exports = router
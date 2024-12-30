const express = require('express')
const { authMiddleware } = require('../middleware/auth')
const { CONSTANTS } = require('../constant/constant')
const validationMiddleware = require('../middleware/validation')
const { 
    addRole, 
    getRoleById, 
    getRole, 
    updateRole } = require('../validations/role')
const { RoleController } = require('../controllers/role')
const router = express.Router()

router.post('/add-role', 
    // authMiddleware([CONSTANTS.ADMIN]),
    validationMiddleware(addRole),
    RoleController.addRole
)

router.get('/list-role',
    // authMiddleware([CONSTANTS.ADMIN, CONSTANTS.USER]),
    validationMiddleware(getRole, true),
    RoleController.getRole 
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
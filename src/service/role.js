const { RoleDal } = require("../dal/role")

class RoleService {
    static async addRole(roleObj, userId) {
        return RoleDal.create(roleObj, userId)
    }

    static async getRoleById(id) {
        return RoleDal.getByIndex('id', id)
    }

    static async getRole(params) {
        const {limit, page, title} = params
        let offset = null
        if(page && limit) {
            offset = (page - 1) * limit
        }
        return RoleDal.getRole({offset, limit, title})  
    }

    static async updateRole(id, data, userId) {
        const array = Object.entries(data).map(([key, value]) => ({column: key, value}))
        return RoleDal.updateRole(id, array, userId)
    }

    static async deleteRole(id) {
        return RoleDal.deleteRole(id)
    }
}

module.exports = { RoleService }
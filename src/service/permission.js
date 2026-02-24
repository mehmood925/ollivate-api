const { PermissionDal } = require("../dal/permission")

class PermissionService {
    static async addPermission(permissionObj, userId) {
        return PermissionDal.create(permissionObj, userId)
    }

    static async getPermissionById(id) {
        return PermissionDal.getByIndex('id', id)
    }

    static async getPermission(params) {
        const {limit, page, title, api_endpoint} = params
        let offset = null
        if(page && limit) {
            offset = (page - 1) * limit
        }
        return PermissionDal.getPermission({offset, limit, title, api_endpoint})  
    }

    static async updatePermission(id, data, userId) {
        const array = Object.entries(data).map(([key, value]) => ({column: key, value}))
        return PermissionDal.updatePermission(id, array, userId)
    }

    static async deletePermission(id) {
        return PermissionDal.deletePermission(id)
    }
}

module.exports = { PermissionService }
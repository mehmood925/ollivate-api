const errorMessages = require("../constant/error-messages")
const { RoleService } = require("../service/role")
const CustomError = require("../utils/error")
const { responseHandler } = require("../utils/response")

class RoleController {
    static async addRole(req, res, next) {
        try {
            const userId = req.headers.loggedUser?.id;
            const result = await RoleService.addRole(req.body, userId)
            return responseHandler({
                response: res,
                result
            })
        } catch (error) {
            return next(error)
        }
    }

    static async listRole(req, res, next) {
        try {
            const result = await RoleService.getRole(req.query)
            return responseHandler({
                response: res, 
                result
            })

        } catch (error) {
            return next(error)
        }
    }

    static async getRoleById(req, res, next) {
        try {
            const id = req.params.id
            const result = await RoleService.getRoleById(id)
            if(!result) {
                return responseHandler({
                    response: res,
                    code: 404,
                    message: errorMessages.ROLE_NOT_FOUND.message,
                    result: null
                })
            }
            return responseHandler({
                response: res,
                result 
            })
        } catch (error) {
            return next(error)
        }
    }

    static async updateRole(req, res, next) {
        try {
            const {body, params} = req
            const userId = req.headers.loggedUser?.id;
            if(Object.keys(body).length === 0) {
                return responseHandler({
                    response: res,
                    result:null,
                    code:400,
                    message: errorMessages?.ROLE_INVALID_INPUT.message
                })
            } 
            const role = await RoleService.getRoleById(params?.id)
            if(!role) throw new CustomError(errorMessages?.ROLE_NOT_FOUND)
            const result = await RoleService.updateRole(params?.id, body, userId)
            return responseHandler({
                response: res,
                result
            })
        } catch (error) {
            return next(error)
        }
    }

    static async deleteRole(req, res, next) {
        try {
            const { id } = req.params
            const role = await RoleService.getRoleById(id)
            if(!role) {
                throw new CustomError(errorMessages?.ROLE_NOT_FOUND)
            }
            const result = await RoleService.deleteRole(id)
            return responseHandler({
                response: res,
                result
            })
        } catch (error) {
          next(error)  
        }
    }
}


module.exports = { RoleController }
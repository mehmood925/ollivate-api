const errorMessages = require("../constant/error-messages")
const { PermissionService } = require("../service/permission")
const CustomError = require("../utils/error")
const { responseHandler } = require("../utils/response")

class PermissionController {
    static async addPermission(req, res, next) {
        try {
            const userId = req.headers.loggedUser?.id;
            const result = await PermissionService.addPermission(req.body, userId)
            return responseHandler({
                response: res,
                result
            })
        } catch (error) {
            return next(error)
        }
    }

    static async getPermission(req, res, next) {
        try {
            const result = await PermissionService.getPermission(req.query)
            return responseHandler({
                response: res, 
                result
            })

        } catch (error) {
            return next(error)
        }
    }

    static async getPermissionById(req, res, next) {
        try {
            const id = req.params.id
            const result = await PermissionService.getPermissionById(id)
            if(!result) {
                return responseHandler({
                    response: res,
                    code: 404,
                    message: errorMessages.PERMISSION_NOT_FOUND.message,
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

    static async updatePermission(req, res, next) {
        try {
            const {body, params} = req
            const userId = req.headers.loggedUser?.id;
            if(Object.keys(body).length === 0) {
                return responseHandler({
                    response: res,
                    result:null,
                    code:400,
                    message: errorMessages?.PERMISSION_INVALID_INPUT.message
                })
            } 
            const permission = await PermissionService.getPermissionById(params?.id)
            if(!permission) throw new CustomError(errorMessages?.PERMISSION_NOT_FOUND)
            const result = await PermissionService.updatePermission(params?.id, body, userId)
            return responseHandler({
                response: res,
                result
            })
        } catch (error) {
            return next(error)
        }
    }

    static async deletePermission(req, res, next) {
        try {
            const { id } = req.params
            const permission = await PermissionService.getPermissionById(id)
            if(!permission) {
                throw new CustomError(errorMessages?.PERMISSION_NOT_FOUND)
            }
            const result = await PermissionService.deletePermission(id)
            return responseHandler({
                response: res,
                result
            })
        } catch (error) {
          next(error)  
        }
    }
}


module.exports = { PermissionController }
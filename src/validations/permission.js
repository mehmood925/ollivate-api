const joi  = require('joi')
const { safeString } = require('./customValidation');


module.exports.addPermission = joi.object({
    title: safeString.string()
        .htmlStrip()
        .withoutEquals()
        .withoutBraces()
        .trim()
        .max(80)
        .required(),
    api_endpoint: safeString.string()
        .htmlStrip()
        .withoutEquals()
        .withoutBraces()
        .trim()
        .max(80)
        .required()
})

module.exports.getPermission = joi.object({
    page: joi.number().min(1).max(1000).optional(),
    limit: joi.number().min(1).max(1000).optional(),
    title: safeString.string().htmlStrip().withoutBraces().withoutEquals().optional(),
    api_endpoint: safeString.string().htmlStrip().withoutBraces().withoutEquals().optional()
})

module.exports.getPermissionById = joi.object({
    id: joi.number().min(1).required()
})

module.exports.updatePermission = joi.object({
    title: safeString.string().htmlStrip().withoutBraces().withoutEquals().optional(),
    api_endpoint: safeString.string().htmlStrip().withoutBraces().withoutEquals().optional()
})
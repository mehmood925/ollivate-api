const joi  = require('joi')
const { safeString } = require('./customValidation');


module.exports.addRole = joi.object({
    title: safeString.string()
        .htmlStrip()
        .withoutEquals()
        .withoutBraces()
        .trim()
        .max(80)
        .required()
})

module.exports.listRole = joi.object({
    page: joi.number().min(1).max(1000).optional(),
    limit: joi.number().min(1).max(1000).optional(),
    title: safeString.string().htmlStrip().withoutBraces().withoutEquals().optional()
})

module.exports.getRoleById = joi.object({
    id: joi.number().min(1).required()
})

module.exports.updateRole = joi.object({
    title: safeString.string().htmlStrip().withoutBraces().withoutEquals().optional()
})
const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.saveUserNotes = Joi.object({
    content: safeString.string().htmlStrip().withoutBraces().withoutEquals().max(10000).required(),
    tag_id: Joi.number().strict().min(1).required()
});

module.exports.updateUserNotes = Joi.object({
    content: safeString.string().htmlStrip().withoutBraces().withoutEquals().max(10000).required()
});

module.exports.getAllUserNotes = Joi.object({
    page: Joi.number().min(1).max(1000).required(),
    limit: Joi.number().min(1).max(30).required(),
    filter: Joi.object().pattern(
        safeString.string().htmlStrip().max(100).allow(''),
        safeString.string().htmlStrip().max(100).allow('')
    ),
    search: safeString.string().htmlStrip().max(100).allow('')
})
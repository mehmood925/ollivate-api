const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.starQuestion = Joi.object({
    tag_id: Joi.number().strict().min(1).required(),
    isStarred: Joi.bool().required()
});

module.exports.getAllUserStarred = Joi.object({
    page: Joi.number().min(1).max(1000).required(),
    limit: Joi.number().min(1).max(30).required(),
    filter: Joi.object().pattern(
        safeString.string().htmlStrip().withoutBraces().withoutEquals().max(100).allow(''),
        safeString.string().htmlStrip().withoutBraces().withoutEquals().max(100).allow(''),
    ),
    search: safeString.string().htmlStrip().withoutBraces().withoutEquals().max(100).allow('')
})
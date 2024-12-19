const Joi = require('joi');

module.exports.starQuestion = Joi.object({
    tag_id: Joi.number().strict().min(1).required(),
    isStarred: Joi.bool().required()
});
const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.leaderboardStandings = Joi.object({
    filter: Joi.object({
        main: safeString.string().valid('all', 'state', 'school', 'graduation_year'),
        school: safeString.string().pattern(/^\d+(,\d+)*?$/).messages({
            'string.pattern.base': 'School must be a comma-separated list of integers.',
        }),
        date: safeString.string().valid('date', 'month_to_date', 'year_to_date'),
    }),
    include_best_filter: Joi.boolean().valid(true, false).default(false),
    direction: Joi.string().valid('before', 'after'),
    page: Joi.number().positive().min(1).when('direction', { is: Joi.exist(), then: Joi.required() }),
    limit: Joi.number().positive().min(1).when('direction', { is: Joi.exist(), then: Joi.required() })
});

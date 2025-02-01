const Joi = require('joi');

const createExamSchema = Joi.object({
  name: Joi.string().min(1).required(),
  is_game_mode: Joi.boolean().required(),
  question_count: Joi.number().min(1).required(),
  starred: Joi.boolean().required(),
  notes: Joi.boolean().required(),
  tags: Joi.array()
    .items(
      Joi.object({
        tag_id: Joi.number().min(1).required(),
        tag_type: Joi.string().valid('domain', 'category', 'topic').required(),
      }),
    )
    .required(),
});

module.exports = {
  createExamSchema,
};

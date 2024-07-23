const Joi = require('joi');
const { safeString } = require('./customValidation');

module.exports.listConsoleDomains = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(1000).required(),
  filters: Joi.object({
    name: Joi.array()
      .items(
        safeString
          .string()
          .htmlStrip()
          .withoutEquals()
          .trim()
          .max(80)
          .required(),
      )
      .allow(null)
      .required(),
    status: Joi.array()
      .items(Joi.string().valid('active', 'inactive').required())
      .allow(null)
      .required(),
    createdBy: Joi.array()
      .items(Joi.number().integer().max(100000).required())
      .allow(null)
      .required(),
    fromDate: Joi.date().iso().allow(null).required(),
    toDate: Joi.date().iso().allow(null).required(),
  }).required(),
});

module.exports.listConsoleCategories = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(1000).required(),
  filters: Joi.object({
    name: Joi.array()
      .items(
        safeString
          .string()
          .htmlStrip()
          .withoutEquals()
          .trim()
          .max(80)
          .required(),
      )
      .allow(null)
      .required(),
    status: Joi.array()
      .items(Joi.string().valid('active', 'inactive').required())
      .allow(null)
      .required(),
    createdBy: Joi.array()
      .items(Joi.number().integer().max(100000).required())
      .allow(null)
      .required(),
    domainId: Joi.array()
      .items(Joi.number().integer().max(100000).required())
      .allow(null)
      .required(),
    fromDate: Joi.date().iso().allow(null).required(),
    toDate: Joi.date().iso().allow(null).required(),
  }).required(),
});

module.exports.createCategory = Joi.object({
  name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .max(80)
    .required(),
  domainId: Joi.number().min(1).max(100000).required(),
});

module.exports.updateCategory = Joi.object({
  id: Joi.number().min(1).max(100000).required(),
  name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .max(80)
    .trim()
    .allow(null)
    .required(),
  status: Joi.string().valid('active', 'inactive').allow(null).required(),
  domainId: Joi.number().integer().allow(null).required(),
});

module.exports.createTopic = Joi.object({
  name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .max(80)
    .required(),
  categoryId: Joi.number().min(1).max(100000).required(),
});

module.exports.listConsoleTopics = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(1000).required(),
  filters: Joi.object({
    name: Joi.array()
      .items(
        safeString
          .string()
          .htmlStrip()
          .withoutEquals()
          .trim()
          .max(80)
          .required(),
      )
      .allow(null)
      .required(),
    status: Joi.array()
      .items(Joi.string().valid('active', 'inactive').required())
      .allow(null)
      .required(),
    createdBy: Joi.array()
      .items(Joi.number().integer().max(100000).required())
      .allow(null)
      .required(),
    categoryId: Joi.array()
      .items(Joi.number().integer().max(100000).required())
      .allow(null)
      .required(),
    fromDate: Joi.date().iso().allow(null).required(),
    toDate: Joi.date().iso().allow(null).required(),
  }).required(),
});

module.exports.updateTopic = Joi.object({
  id: Joi.number().min(1).max(100000).required(),
  name: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .max(80)
    .trim()
    .allow(null)
    .required(),
  status: Joi.string().valid('active', 'inactive').allow(null).required(),
  categoryId: Joi.number().integer().allow(null).required(),
});

module.exports.listConsoleQuestions = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(1000).required(),
  filters: Joi.object({
    name: Joi.array()
      .items(
        safeString
          .string()
          .htmlStrip()
          .withoutEquals()
          .trim()
          .max(80)
          .required(),
      )
      .allow(null)
      .required(),
    status: Joi.array()
      .items(Joi.string().valid('active', 'inactive').required())
      .allow(null)
      .required(),
    type: Joi.array()
      .items(Joi.string().valid('M.C.Q').required())
      .allow(null)
      .required(),
    topicId: Joi.array()
      .items(Joi.number().integer().max(100000).required())
      .allow(null)
      .required(),
    fromDate: Joi.date().iso().allow(null).required(),
    toDate: Joi.date().iso().allow(null).required(),
  }).required(),
});

module.exports.createQuestion = Joi.object({
  title: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .max(5000)
    .required(),
  topicId: Joi.number().min(1).max(100000).required(),
  categoryId: Joi.number().min(1).max(100000).required(),
  format: Joi.string().valid('M.C.Q').required(),
  hint: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .max(5000)
    .required(),
  rational: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .max(5000)
    .required(),
  url: safeString.string().htmlStrip().allow(null).required(),
  correctOptions: Joi.array().items(Joi.string()).min(1).required(),
  otherOptions: Joi.array().items(Joi.string()).min(1).required(),
});

module.exports.updateQuestion = Joi.object({
  questionId: Joi.number().required(),
  hint: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .max(5000)
    .required()
    .allow(null),
  rational: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .max(5000)
    .required()
    .allow(null),
  title: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .max(5000)
    .required()
    .allow(null),
  correctOptions: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().allow(null),
        title: safeString.string().htmlStrip().withoutEquals().required(),
      }),
    )
    .required()
    .allow(null),
  otherOptions: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().allow(null),
        title: safeString.string().htmlStrip().withoutEquals().required(),
      }),
    )
    .required()
    .allow(null),
  status: Joi.string().valid('active', 'inactive').required().allow(null),
  format: Joi.string().valid('M.C.Q').required(),
  domain: Joi.object({
    updatedDomainId: Joi.number().required(),
    existingDomainQuestionCount: Joi.number().required(),
    categoryId: Joi.number().required(),
    categoryQuestionCount: Joi.number().required(),
  })
    .required()
    .allow(null),
  category: Joi.object({
    updatedCategoryId: Joi.number().required(),
    existingCategoryQuestionCount: Joi.number().required(),
    topicId: Joi.number().required(),
    topicQuestionCount: Joi.number().required(),
  })
    .required()
    .allow(null),
});

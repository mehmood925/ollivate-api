const Joi = require('joi');
const { safeString } = require('./customValidation');
const { CONSTANTS } = require('../constant/constant');



const fileSchema = Joi.object({
  fieldname: Joi.string().required(),
  originalname: Joi.string().required(),
  encoding: Joi.string().required(),
  mimetype: Joi.string().required(),
  buffer: Joi.binary().required(),
  size: Joi.number().positive().required(),
});

module.exports.listConsoleDomains = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(1000).required(),
  filters: Joi.object({
    name: Joi.array()
      .items(
        safeString
          .string()
          .htmlStrip()
          // .withoutEquals()
          .withoutBraces()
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

  roleType: Joi.string().valid(CONSTANTS.CRNA, CONSTANTS.SRNA).default(CONSTANTS.SRNA),

  filters: Joi.object({
    name: Joi.array()
      .items(
        safeString
          .string()
          .htmlStrip()
          .withoutBraces()
          .trim()
          .max(80)
          .required()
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

    domainId: Joi.alternatives().conditional(Joi.ref('roleType'), {
      is: 'srna',
      then: Joi.array()
        .items(Joi.number().integer().max(100000).required())
        .required(),
      otherwise: Joi.optional(),
    }),

    fromDate: Joi.date().iso().allow(null).required(),
    toDate: Joi.date().iso().allow(null).required(),
  }).required(),
});


module.exports.createCategory = Joi.object({
  name: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .withoutBraces()
    .trim()
    .max(80)
    .required(),

  roleType: Joi.string()
    .valid(CONSTANTS.CRNA, CONSTANTS.SRNA)
    .default(CONSTANTS.SRNA),

  domainId: Joi.alternatives().conditional('roleType', {
    is: CONSTANTS.SRNA,
    then: Joi.number().min(1).max(100000).required(),
    otherwise: Joi.optional()
  }),
});


module.exports.updateCategory = Joi.object({
  id: Joi.number().min(1).max(100000).required(),

  name: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .withoutBraces()
    .max(80)
    .trim()
    .allow(null)
    .required(),

  status: Joi.string()
    .valid('active', 'inactive')
    .allow(null)
    .required(),

  roleType: Joi.string()
    .valid(CONSTANTS.CRNA, CONSTANTS.SRNA)
    .default(CONSTANTS.SRNA),

  domainId: Joi.alternatives().conditional('roleType', {
    is: CONSTANTS.SRNA,
    then: Joi.number().integer().min(1).max(100000).required(),
    otherwise: Joi.any().valid(null).optional(),
  }),
});




module.exports.createTopic = Joi.object({
  name: safeString
    .string()
    .htmlStrip()
    .withoutBraces()
    .trim()
    .max(80)
    .required(),

  categoryId: Joi.number().min(1).max(100000).required(),

  // Optional roleType — defaults to "srna" behavior (no required files)
  roleType: Joi.string().valid(CONSTANTS.CRNA, CONSTANTS.SRNA).default(CONSTANTS.SRNA),


  horizontal_pdf: Joi.when('roleType', {
    is: CONSTANTS.CRNA,
    then: fileSchema.required(),
    otherwise: Joi.any().optional(), // if missing or 'srna', optional
  }),

  vertical_pdf: Joi.when('roleType', {
    is: CONSTANTS.CRNA,
    then: fileSchema.required(),
    otherwise: Joi.any().optional(),
  })
});

module.exports.listConsoleTopics = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(1000).required(),
  roleType: Joi.string().valid(CONSTANTS.CRNA, CONSTANTS.SRNA).default(CONSTANTS.SRNA),
  filters: Joi.object({
    name: Joi.array()
      .items(
        safeString
          .string()
          .htmlStrip()
          // .withoutEquals()
          .withoutBraces()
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
    // .withoutEquals()
    .withoutBraces()
    .max(80)
    .trim()
    .allow(null)
    .required(),
  status: Joi.string().valid('active', 'inactive').allow(null).required(),
  categoryId: Joi.number().integer().allow(null).required(),

  roleType: Joi.string()
    .valid(CONSTANTS.CRNA, CONSTANTS.SRNA)
    .default(CONSTANTS.SRNA),

  horizontal_pdf: Joi.when('roleType', {
    is: CONSTANTS.CRNA,
    then: Joi.alternatives()
      .try(fileSchema, Joi.string().uri())
      .required(),
    otherwise: Joi.alternatives()
      .try(fileSchema, Joi.string().uri())
      .optional(),
  }),

  vertical_pdf: Joi.when('roleType', {
    is: CONSTANTS.CRNA,
    then: Joi.alternatives()
      .try(fileSchema, Joi.string().uri())
      .required(),
    otherwise: Joi.alternatives()
      .try(fileSchema, Joi.string().uri())
      .optional(),
  }),
});


module.exports.listConsoleQuestions = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(1000).required(),
  filters: Joi.object({
    orphanQuestions: Joi.boolean().strict().required(),
    targetRole: Joi.string().valid(CONSTANTS.ROLE_CRNA, CONSTANTS.ROLE_SRNA).required(),
    name: Joi.array()
      .items(
        safeString
          .string()
          .htmlStrip()
          // .withoutEquals()
          // .withoutBraces()
          .trim()
          .max(100000)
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
    flagged: Joi.boolean().allow(null).required(),
    topicId: Joi.array()
      .items(Joi.number().integer().max(100000).required())
      .allow(null)
      .required(),
    fromDate: Joi.date().iso().allow(null).required(),
    toDate: Joi.date().iso().allow(null).required(),
    hasImage: safeString.string()
    .valid(true, false)
    .allow(null)
  }).required(),
});

const parseJsonArray = (value, helpers) => {
  try {
    if(!value || value === 'null') return true;

    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return helpers.error('any.invalid', { message: 'Must be an array' });
    }

    if (parsed.length < 1) {
      return helpers.error('any.invalid', { message: 'Array must have at least one item' });
    }

    if (!parsed.every(item => typeof item === 'string' || typeof item === 'object' || typeof item === 'number')) {
      return helpers.error('any.invalid', { message: 'All array items must be strings or object' });
    }

    return value;
  } catch (e) {
    console.log(e)
    return helpers.error('any.invalid', { message: 'Invalid JSON' });
  }
};

module.exports.createQuestion = Joi.object({
  title: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .withoutBraces()
    .trim()
    .max(100000)
    .required(),
  topicId: Joi.number().min(1).max(100000).required(),
  categoryId: Joi.number().min(1).max(100000).required(),
  format: Joi.string().valid('M.C.Q').required(),
  hint: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .trim()
    .max(100000)
    .required(),
  rational: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .trim()
    .max(100000)
    .required(),
  reference: safeString.string().htmlStrip().allow(null, '').required(),
  targetRole: Joi.string().valid(CONSTANTS.ROLE_CRNA, CONSTANTS.ROLE_SRNA).required(),

  icon: Joi.object({
    fieldname: Joi.string().required(),
    originalname: Joi.string().required(),
    encoding: Joi.string().required(),
    mimetype: Joi.string().required(),
    buffer: Joi.binary().required(),
    size: Joi.number().positive().required(),
  }).optional(),
  hintUrl: Joi.object({
    fieldname: Joi.string().required(),
    originalname: Joi.string().required(),
    encoding: Joi.string().required(),
    mimetype: Joi.string().required(),
    buffer: Joi.binary().required(),
    size: Joi.number().positive().required(),
  }).optional(),
  rationaleUrl: Joi.object({
    fieldname: Joi.string().required(),
    originalname: Joi.string().required(),
    encoding: Joi.string().required(),
    mimetype: Joi.string().required(),
    buffer: Joi.binary().required(),
    size: Joi.number().positive().required(),
  }).optional(),
  correctOptions: Joi.string().required().custom(parseJsonArray, 'validate JSON array'),
  otherOptions: Joi.string().required().custom(parseJsonArray, 'validate JSON array'),
});

const stringOrNullNumber = () => Joi.alternatives().try(
  Joi.string().valid('null').strip().default(null),
  Joi.number(),
  Joi.string().pattern(/^\d+$/).custom((value, helpers) => {
    return Number(value);
  }, 'String to number conversion')
);

module.exports.updateQuestion = Joi.object({
  questionId: Joi.number().required(),
  hint: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .trim()
    .max(100000)
    .required()
    .allow(null),
  rational: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .trim()
    .max(100000)
    .required()
    .allow(null),
  title: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .trim()
    .max(100000)
    .required()
    .allow(null),
  flagged: Joi.number().integer().min(0).max(1000000).required(),
  status: Joi.string().valid('active', 'inactive').required().allow(null),
  format: Joi.string().valid('M.C.Q').required(),
  updatedTopicId: stringOrNullNumber().allow(null),
  lessonId: Joi.number().min(1).max(100000).required().allow(null),
  reference: safeString.string().htmlStrip().allow(null, '').required(),
  targetRole: Joi.string().valid(CONSTANTS.ROLE_CRNA, CONSTANTS.ROLE_SRNA).required(),
  
  icon: Joi.object({
    fieldname: Joi.string().required(),
    originalname: Joi.string().required(),
    encoding: Joi.string().required(),
    mimetype: Joi.string().required(),
    buffer: Joi.binary().required(),
    size: Joi.number().positive().required(),
  }).optional(),
  hintUrl: Joi.object({
    fieldname: Joi.string().required(),
    originalname: Joi.string().required(),
    encoding: Joi.string().required(),
    mimetype: Joi.string().required(),
    buffer: Joi.binary().required(),
    size: Joi.number().positive().required(),
  }).optional(),
  rationaleUrl: Joi.object({
    fieldname: Joi.string().required(),
    originalname: Joi.string().required(),
    encoding: Joi.string().required(),
    mimetype: Joi.string().required(),
    buffer: Joi.binary().required(),
    size: Joi.number().positive().required(),
  }).optional(),
  correctOptions: Joi.string().required().custom(parseJsonArray, 'validate JSON array'),
  otherOptions: Joi.string().required().custom(parseJsonArray, 'validate JSON array'),
  deletedCorrectOptions: Joi.string().required().custom(parseJsonArray, 'validate JSON array'),
  deletedOtherOptions: Joi.string().required().custom(parseJsonArray, 'validate JSON array'),
});

module.exports.listFlaggedQuestions = Joi.object({
  page: Joi.number().min(1).max(1000).required(),
  limit: Joi.number().min(1).max(30).required(),
  targetRole: Joi.string().valid(CONSTANTS.ROLE_CRNA, CONSTANTS.ROLE_SRNA).required()
});

module.exports.reportQuestion = Joi.object({
  reason: safeString.string().min(1).max(1000).required(),
});

module.exports.tutorial = Joi.object({
  platform: safeString.string().valid('mobile', 'web').required(),
});

module.exports.saveTutorialProgress = Joi.object({
  sectionTitle: safeString.string().min(1).max(255).required(),
  sectionCompleted: Joi.boolean().valid(true, false).required(),
  tourCompleted: Joi.boolean().valid(true, false).required(),
});

module.exports.listDataByParentAndType = Joi.object({
  type: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .trim()
    .valid(CONSTANTS.DOMAIN, CONSTANTS.CATEGORY, CONSTANTS.TOPIC, CONSTANTS.LEVEL, CONSTANTS.LESSON, CONSTANTS.QUESTION)
    .required(),
  parentId: Joi.string().min(1).max(1000000).required(),
  targetRole: safeString.string().valid(CONSTANTS.CRNA, CONSTANTS.SRNA),
});

module.exports.updateQuestionIcon = Joi.object({
  questionId: Joi.string().required(),
  targetRole: Joi.string().valid(CONSTANTS.ROLE_CRNA, CONSTANTS.ROLE_SRNA).required(),
  action: Joi.string().valid("create", "update", "delete").required(),
  url: Joi.alternatives().conditional("action", {
     is: "create",
    then: Joi.valid(null).required(), // Must be null for creation
    otherwise: Joi.string().trim().required(), // Required as a string for update & delete
  }),
  file: Joi.alternatives().conditional("action", {
    is: Joi.valid("create", "update"),
    then: Joi.object({
      fieldname: Joi.string().required(),
      originalname: Joi.string().required(),
      encoding: Joi.string().required(),
      mimetype: Joi.string().required(),
      buffer: Joi.binary().required(),
      size: Joi.number().positive().required(),
    }).required().messages({
      "any.required": "File is required for create and update actions.",
      "object.base": "File must be a valid file object.",
    }),
    otherwise: Joi.valid(null).required().messages({
      "any.only": "File must be null for delete action.",
    }),
  }),
  type: safeString.string().valid(CONSTANTS.IMAGES_TYPE.ICON, CONSTANTS.IMAGES_TYPE.HINT_URL, CONSTANTS.IMAGES_TYPE.RATIONALE_URL).required(),
});

module.exports.uploadQuestionIcon = Joi.object({
  // name: safeString.string().htmlStrip().min(1).required(),
  targetRole: Joi.string().valid(CONSTANTS.ROLE_CRNA, CONSTANTS.ROLE_SRNA).required(),
  type: safeString.string().valid(CONSTANTS.IMAGES_TYPE.ICON, CONSTANTS.IMAGES_TYPE.HINT_URL, CONSTANTS.IMAGES_TYPE.RATIONALE_URL).required(),
  file: Joi.object({
    fieldname: Joi.string().required(),
    originalname: Joi.string().required(),
    encoding: Joi.string().required(),
    mimetype: Joi.string().required(),
    buffer: Joi.binary().required(),
    size: Joi.number().positive().required(),
  })
})
module.exports.listByType = Joi.object({
  type: safeString
    .string()
    .htmlStrip()
    .withoutEquals()
    .trim()
    .valid(CONSTANTS.DOMAIN, CONSTANTS.CATEGORY)
    .required(),
  targetRole: safeString.string().valid(CONSTANTS.SRNA, CONSTANTS.CRNA).required(),
});

module.exports.getQuestionById = Joi.object({
  id: Joi.number().min(1).required(),
  targetRole: Joi.string().valid(CONSTANTS.ROLE_CRNA, CONSTANTS.ROLE_SRNA).required(),
});

module.exports.deleteQuestionIcon = Joi.object({
  type: Joi.string().valid('icon', 'hintUrl', 'rationaleUrl').required(),
  questionId: Joi.number().required(),
  targetRole: safeString.string().valid(CONSTANTS.ROLE_CRNA, CONSTANTS.ROLE_SRNA).required()
});

module.exports.duplicateQuestion = Joi.object({
  id: Joi.number().strict().required(),
  duplicatingFor: Joi.string().valid(CONSTANTS.ROLE_CRNA, CONSTANTS.ROLE_SRNA).required(),
});

module.exports.getQuestions = Joi.object({
  page: Joi.number().required(),
  limit: Joi.number().required(),
  search: safeString.string().htmlStrip().withoutEquals().allow(''),
  targetRole: Joi.string().valid(CONSTANTS.ROLE_CRNA, CONSTANTS.ROLE_SRNA).required(),
});

module.exports.updateDuplicateQuestion = Joi.object({
  questionId: Joi.number().required(),
  hint: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .trim()
    .max(100000)
    .required()
    .allow(null),
  rational: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .trim()
    .max(100000)
    .required()
    .allow(null),
  title: safeString
    .string()
    .htmlStrip()
    // .withoutEquals()
    .trim()
    .max(100000)
    .required()
    .allow(null),
  flagged: Joi.number().integer().min(0).max(1000000).required(),
  status: Joi.string().valid('active', 'inactive').required().allow(null),
  format: Joi.string().valid('M.C.Q').required(),
  topicId: Joi.number().min(1).max(100000).required(),
  categoryId: Joi.number().min(1).max(100000).required(),
  reference: safeString.string().htmlStrip().trim().allow(null, ''),
  targetRole: Joi.string().valid(CONSTANTS.ROLE_CRNA, CONSTANTS.ROLE_SRNA).required(),
  
  icon: Joi.object({
    fieldname: Joi.string().required(),
    originalname: Joi.string().required(),
    encoding: Joi.string().required(),
    mimetype: Joi.string().required(),
    buffer: Joi.binary().required(),
    size: Joi.number().positive().required(),
  }).optional(),
  hintUrl: Joi.object({
    fieldname: Joi.string().required(),
    originalname: Joi.string().required(),
    encoding: Joi.string().required(),
    mimetype: Joi.string().required(),
    buffer: Joi.binary().required(),
    size: Joi.number().positive().required(),
  }).optional(),
  rationaleUrl: Joi.object({
    fieldname: Joi.string().required(),
    originalname: Joi.string().required(),
    encoding: Joi.string().required(),
    mimetype: Joi.string().required(),
    buffer: Joi.binary().required(),
    size: Joi.number().positive().required(),
  }).optional(),
  correctOptions: Joi.string().required().custom(parseJsonArray, 'validate JSON array'),
  otherOptions: Joi.string().required().custom(parseJsonArray, 'validate JSON array'),
  deletedCorrectOptions: Joi.string().required().custom(parseJsonArray, 'validate JSON array'),
  deletedOtherOptions: Joi.string().required().custom(parseJsonArray, 'validate JSON array'),
});
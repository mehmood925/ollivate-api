const Joi = require(`joi`);

const safeString = Joi.extend((joi) => ({
  type: 'string',
  base: joi.string(),
  messages: {
    'string.htmlStrip': '{{#label}} not contain any html tags',
    'string.withoutEquals': '{{#label}} should not contain "="',
    'string.withoutBraces': '{{#label}} should not contain braces or curly brackets',
  },
  rules: {
    htmlStrip: {
       validate(value, helpers) {
        const htmlTagRegex = /<\/?[a-z][a-z0-9]*\b[^>]*>/gi;
        // Test only tags like <b>, <div>, <span class="...">, </tag>, etc.
        if (!htmlTagRegex.test(value)) {
          return value;
        }
        return helpers.error('string.htmlStrip');
      },
    },
    withoutEquals: {
      validate(value, helpers) {
        if (!value.includes('=')) {
          return value;
        }
        return helpers.error('string.withoutEquals');
      },
    },
    withoutBraces: {
      validate(value, helpers) {
        if (!value.includes('(') && !value.includes(')') && !value.includes('{') && !value.includes('}')) {
          return value;
        }
        return helpers.error('string.withoutBraces');
      },
    },
  },
}));

module.exports = {
  safeString,
};

const path = require('path');

// Only allow PDF
const expectedMimeExtPairs = {
  'application/pdf': ['.pdf'],
};

const isValidFile = (file) => {
  const validExts = expectedMimeExtPairs[file.mimetype];
  const fileExt = path.extname(file.originalname).toLowerCase();
  return validExts && validExts.includes(fileExt);
};

const validationMiddleware =
  (validationObject, isGet = false) =>
  (req, res, next) => {
    let body;
    const queryParams = Object.fromEntries(
      Object.entries(req.query).map(([key, value]) => [
        key,
        value === 'null' ? null : value,
      ])
    );

    // Handle GET requests
    if (isGet) {
      body = Object.keys(req.query).length
        ? { ...req.params, ...queryParams }
        : req.params;
    } else {
      // Handle POST/PUT with optional query merging
      body = Object.keys(req.query).length
        ? { ...req.body, ...queryParams }
        : req.body;

      // File validation
      if (req.file) {
        body.file = req.file;
      } else if (req.files) {
        for (const [key, value] of Object.entries(req.files)) {
          const file = value[0];
          if (!isValidFile(file)) {
            return res.status(400).send({
              code: 400,
              message: `${key} must be a PDF (.pdf)`,
              result: null,
            });
          }
          body[key] = file;
        }
      } else {
        if (body.file === '' || body.file === 'null') {
          body.file = null;
        }
      }
    }

    // Joi validation
    const { error } = validationObject.validate(body);
    if (error) {
      const errMessage =
        error.details?.[0]?.message || error.message || 'Validation failed';
      return res.status(400).send({
        code: 400,
        message: errMessage,
        result: null,
      });
    }

    return next();
  };

module.exports = validationMiddleware;
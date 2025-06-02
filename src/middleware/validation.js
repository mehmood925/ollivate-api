const path = require('path');





// Securely checks if a file is a real PDF by reading its content header (first 5 bytes).
// Requires multer.memoryStorage() so the file is available in memory via file.buffer
const isValidPDFFile = (file) => {
  const buffer = file?.buffer;
  if (!buffer || buffer.length < 5) return false;

  const header = buffer.slice(0, 5).toString('utf-8');
  return header === '%PDF-'; // Real PDF files start with "%PDF-"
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
      // Handle POST/PUT requests
      body = Object.keys(req.query).length
        ? { ...req.body, ...queryParams }
        : req.body;

      // Handle single file (req.file)
      if (req.file) {
        body.file = req.file;
      }

      // Handle multiple files (req.files)
      else if (req.files) {
        for (const [key, value] of Object.entries(req.files)) {
          const file = value[0];
          if (!isValidPDFFile(file)) {
            return res.status(400).send({
              code: 400,
              message: `${key} must be a valid PDF (content check failed)`,
              result: null,
            });
          }
          body[key] = file;
        }
      }
      else {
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
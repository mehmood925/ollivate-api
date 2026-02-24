const pdfParse = require('pdf-parse');
const { CONSTANTS } = require('../constant/constant');

// ✅ Validates PDF content by parsing it using pdf-parse
const isValidPDFFile = async (file) => {
  const buffer = file.buffer;
  if (!buffer || buffer.length < 5) return false;

  try {
    await pdfParse(buffer); // Throws error if not a valid/readable PDF
    return true;
  } catch {
    return false;
  }
};

const validationMiddleware =
  (validationObject, isGet = false) =>
  async (req, res, next) => {
    let body;

    // Normalize "null" query string values into null
    const queryParams = Object.fromEntries(
      Object.entries(req.query).map(([key, value]) => [
        key,
        value === 'null' ? null : value,
      ])
    );

    // 🟩 GET Requests
    if (isGet) {
      body = Object.keys(req.query).length
        ? { ...req.params, ...queryParams }
        : req.params;
    } else {
      // 🟩 POST/PUT Requests
      body = Object.keys(req.query).length
        ? { ...req.body, ...queryParams }
        : { ...req.body };

      // ✅ Handle single file upload (req.file)
      if (req.file) {
        body.file = req.file;
      }

      // ✅ Handle multiple file fields (req.files)
      else if (req.files && typeof req.files === 'object' && Object.keys(req.files).length > 0) {
        for (const [key, value] of Object.entries(req.files)) {
          const file = value[0]; // Multer gives file arrays
          // Skip PDF validation for questions icon/images field
          if ([CONSTANTS.IMAGES_TYPE.ICON, CONSTANTS.IMAGES_TYPE.HINT_URL, CONSTANTS.IMAGES_TYPE.RATIONALE_URL].includes(key)) continue;
          const isValid = await isValidPDFFile(file);
          if (!isValid) {
            return res.status(400).send({
              code: 400,
              message: `${key} must be a valid, readable PDF`,
              result: null,
            });
          }
          body[key] = file;
        }
      }

      // ✅ Normalize empty or "null" string files
      else if (body.file === '' || body.file === 'null') {
        body.file = null;
      }
    }

    // ✅ Joi Schema Validation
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
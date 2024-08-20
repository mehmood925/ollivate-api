const path = require('path');

function fileExtensionValidation(req, res, next) {
  const { files } = req;
  const validExtensions = ['.json'];

  const isValid = Object.keys(files).every((key) =>
    files[key].every((file) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!validExtensions.includes(ext)) {
        res.status(400).json({
          error: `Invalid file type for ${key}. Only JSON files are allowed.`,
        });
        return false;
      }
      return true;
    }),
  );

  if (isValid) {
    next();
  }
}

module.exports = { fileExtensionValidation };

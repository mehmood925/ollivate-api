
const validationMiddleware =
  (validationObject, isGet = false) =>
  (req, res, next) => {
    // const body = isGet ? Object.keys(req.query).length  ? req.query : req.params : req.body;
    const queryParams = Object.fromEntries(
      Object.entries(req.query).map(([key, value]) => [key, value === "null" ? null : value])
    );
    
    if (isGet) {
      body = Object.keys(req.query).length 
        ? { ...req.params, ...queryParams } 
        : req.params;
    } else {
      body = Object.keys(req.query).length
        ? { ...req.body, ...queryParams } 
        : req.body;

       // Handle file from formData (conditionally add file)
       if (req.file) {
          body.file = req.file; // Single file
        } else if (req.files) {
          // body.file = req.files; // Multiple files (array)
          Object.entries(req.files).forEach(([key, value]) => {
          // Each key is like 'horizontal_image', value is an array
          body[key] = value[0]; // assign the first file from Multer array
  });
        } else {
          if(body.file === '' || body.file === 'null') body.file = null
        }
    }
    
    const { error } = validationObject.validate(body);
    if (error) {
      let errMessage = error.details[0].message
        ? error.details[0].message
        : error.message;
      return res
        .status(400)
        .send({ code: 400, message: errMessage, result: null });
    }
    return next();
  };

module.exports = validationMiddleware;

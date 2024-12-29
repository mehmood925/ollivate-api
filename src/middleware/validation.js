const validationMiddleware =
  (validationObject, isGet = false) =>
  (req, res, next) => {
    const body = isGet ? Object.keys(req.query).length  ? req.query : req.params : req.body;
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

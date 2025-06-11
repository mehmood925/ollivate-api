const CustomError = require('./error');

const responseHandler = (data) => {
  const { response, message = 'success', result, code = 200, contentType = 'application/json' } = data;
  
  response.status(code);

  // Handle response based on content type
  if (contentType === 'application/json') {
    return response.json({
      code,
      message,
      result,
    });
  }
  
  // For non-JSON responses (like CSV, PDF, etc.), return the raw result
  return response.send(result);
};

const globalErrorHandler = (err, request, response, next) => {
  if (!(err instanceof CustomError)) {
    if (err instanceof Error) {
      err = new CustomError({
        message: err.message,
      });
    }
  }

  if (request?.body?.user) {
    request.body.user = null;
  }
  return responseHandler({
    response,
    message: err.message,
    result: null,
    code: err.code || 500,
    errors: [err],
    isSuccess: false,
  });
};

module.exports = {
  responseHandler,
  globalErrorHandler,
};

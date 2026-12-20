function success(res, status, message, data = {}, pagination) {
  const body = { success: true, message, data };
  if (pagination) body.pagination = pagination;
  return res.status(status).json(body);
}

function errorResponse(res, status, message, code, details = []) {
  return res.status(status).json({
    success: false,
    message,
    error: { code, details }
  });
}

function validationError(res, details) {
  return errorResponse(res, 422, "Validation failed", "VALIDATION_ERROR", details);
}

module.exports = { success, errorResponse, validationError };

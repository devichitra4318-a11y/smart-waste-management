const { errorResponse } = require("../utils/api");

function notFound(req, res) {
  return errorResponse(res, 404, "Route not found", "NOT_FOUND");
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === 11000) {
    return errorResponse(res, 409, "Duplicate resource", "DUPLICATE_RESOURCE");
  }
  if (error.name === "ValidationError") {
    const details = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message
    }));
    return errorResponse(res, 422, "Validation failed", "VALIDATION_ERROR", details);
  }
  if (error.name === "CastError") {
    return errorResponse(res, 400, "Invalid resource identifier", "INVALID_ID");
  }
  const status = error.status || 500;
  const code = error.code || "INTERNAL_ERROR";
  const message = status === 500 ? "Internal server error" : error.message;
  return errorResponse(res, status, message, code, error.details || []);
}

module.exports = { notFound, errorHandler };

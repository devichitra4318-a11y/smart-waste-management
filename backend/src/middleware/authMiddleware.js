const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { errorResponse } = require("../utils/api");

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      return errorResponse(res, 401, "Authentication required", "UNAUTHORIZED");
    }
    const decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    const user = await User.findById(decoded.sub).select("-password");
    if (!user) return errorResponse(res, 401, "Invalid or expired token", "UNAUTHORIZED");
    if (user.isActive === false) return errorResponse(res, 401, "Account is inactive", "UNAUTHORIZED");
    user.role = user.role.toUpperCase();
    req.user = user;
    next();
  } catch (error) {
    return errorResponse(res, 401, "Invalid or expired token", "UNAUTHORIZED");
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return errorResponse(res, 403, "Permission denied", "FORBIDDEN");
    }
    next();
  };
}

module.exports = { authenticate, authorize };

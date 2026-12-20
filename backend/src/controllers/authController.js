const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const { sendPasswordReset } = require("../services/emailService");
const { success, validationError, errorResponse } = require("../utils/api");

function tokenFor(user) {
  return jwt.sign({ role: user.role }, process.env.JWT_SECRET, {
    subject: user._id.toString(),
    expiresIn: process.env.JWT_EXPIRES_IN || "7d"
  });
}

function safeUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role.toUpperCase(), createdAt: user.createdAt };
}

function resetLinkFor(token) {
  const frontendOrigin = (process.env.CLIENT_URL || "http://localhost:5176")
    .split(",")
    .map((value) => value.trim())
    .find(Boolean);
  return `${frontendOrigin}/reset-password/${token}`;
}

async function register(req, res, next) {
  try {
    const { name, email, password, confirmPassword } = req.body;
    const details = [];
    if (!name || name.trim().length < 2) details.push({ field: "name", message: "Name must contain at least 2 characters" });
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) details.push({ field: "email", message: "A valid email is required" });
    if (!password || password.length < 8) details.push({ field: "password", message: "Password must contain at least 8 characters" });
    if (password !== confirmPassword) details.push({ field: "confirmPassword", message: "Passwords do not match" });
    if (details.length) return validationError(res, details);
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return errorResponse(res, 409, "Email already registered", "DUPLICATE_RESOURCE");
    const user = await User.create({ name, email, password, role: "USER" });
    return success(res, 201, "Registration completed successfully", { token: tokenFor(user), user: safeUser(user) });
  } catch (error) { next(error); }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return validationError(res, [
      ...(!email ? [{ field: "email", message: "Email is required" }] : []),
      ...(!password ? [{ field: "password", message: "Password is required" }] : [])
    ]);
    const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
    if (!user || !(await user.comparePassword(password))) {
      return errorResponse(res, 401, "Invalid email or password", "INVALID_CREDENTIALS");
    }
    if (user.role.toUpperCase() === "ADMIN" && user.isActive === false) {
      return errorResponse(res, 403, "This administrator account is inactive", "INACTIVE_ADMIN");
    }
    return success(res, 200, "Login completed successfully", { token: tokenFor(user), user: safeUser(user) });
  } catch (error) { next(error); }
}

async function me(req, res) {
  return success(res, 200, "Profile retrieved successfully", { user: safeUser(req.user) });
}

async function updateProfile(req, res, next) {
  try {
    const { name, email, currentPassword, newPassword, confirmPassword } = req.body;
    const details = [];
    if (name !== undefined && name.trim().length < 2) details.push({ field: "name", message: "Name must contain at least 2 characters" });
    if (email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) details.push({ field: "email", message: "A valid email is required" });
    if (newPassword !== undefined) {
      if (!currentPassword) details.push({ field: "currentPassword", message: "Current password is required" });
      if (newPassword.length < 8) details.push({ field: "newPassword", message: "New password must contain at least 8 characters" });
      if (newPassword !== confirmPassword) details.push({ field: "confirmPassword", message: "Passwords do not match" });
    }
    if (details.length) return validationError(res, details);
    const user = await User.findById(req.user._id).select("+password");
    if (newPassword !== undefined && !(await user.comparePassword(currentPassword))) {
      return errorResponse(res, 401, "Current password is incorrect", "INVALID_CURRENT_PASSWORD");
    }
    if (name !== undefined) user.name = name;
    if (email !== undefined) user.email = email.toLowerCase();
    if (newPassword !== undefined) user.password = newPassword;
    await user.save();
    return success(res, 200, "Profile updated successfully", { user: safeUser(user) });
  } catch (error) { next(error); }
}

async function forgotPassword(req, res, next) {
  try {
    const email = req.body.email?.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return validationError(res, [{ field: "email", message: "A valid email is required" }]);
    }
    const user = await User.findOne({ email });
    if (user) {
      const token = crypto.randomBytes(32).toString("hex");
      user.resetPasswordToken = crypto.createHash("sha256").update(token).digest("hex");
      user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();
      const resetUrl = resetLinkFor(token);
      try {
        await sendPasswordReset(user.email, resetUrl);
      } catch (error) {
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();
        if (error.code === "SMTP_CONFIGURATION_ERROR" || error.code === "SMTP_DELIVERY_ERROR") {
          return errorResponse(
            res,
            503,
            "Password reset email is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and EMAIL_FROM in the backend environment.",
            "EMAIL_SERVICE_UNAVAILABLE"
          );
        }
        throw error;
      }
    }
    return success(res, 200, "If an account exists for that email, a reset link has been sent", {});
  } catch (error) { next(error); }
}

async function resetPassword(req, res, next) {
  try {
    const { token } = req.params;
    const { password, confirmPassword } = req.body;
    const details = [];
    if (!password || password.length < 8) details.push({ field: "password", message: "Password must contain at least 8 characters" });
    if (password !== confirmPassword) details.push({ field: "confirmPassword", message: "Passwords do not match" });
    if (details.length) return validationError(res, details);
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() }
    }).select("+password +resetPasswordToken +resetPasswordExpires");
    if (!user) return errorResponse(res, 400, "Reset link is invalid or has expired", "INVALID_RESET_TOKEN");
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();
    return success(res, 200, "Password reset completed successfully", {});
  } catch (error) { next(error); }
}

module.exports = { register, login, me, updateProfile, forgotPassword, resetPassword };

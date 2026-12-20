const User = require("../models/User");
const { success, validationError, errorResponse } = require("../utils/api");

const adminRoles = ["ADMIN", "admin"];

function publicAdmin(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: "ADMIN",
    isActive: user.isActive !== false,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  };
}

async function listAdmins(req, res, next) {
  try {
    const admins = await User.find({ role: { $in: adminRoles } })
      .select("name email role isActive createdAt updatedAt")
      .sort({ createdAt: 1 });
    return success(res, 200, "Administrator accounts retrieved successfully", admins.map(publicAdmin));
  } catch (error) { next(error); }
}

async function createAdmin(req, res, next) {
  try {
    const { name, email, temporaryPassword, confirmPassword } = req.body;
    const details = [];
    if (!name || name.trim().length < 2) details.push({ field: "name", message: "Name must contain at least 2 characters" });
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) details.push({ field: "email", message: "A valid email is required" });
    if (!temporaryPassword || temporaryPassword.length < 8) details.push({ field: "temporaryPassword", message: "Temporary password must contain at least 8 characters" });
    if (temporaryPassword !== confirmPassword) details.push({ field: "confirmPassword", message: "Passwords do not match" });
    if (details.length) return validationError(res, details);
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return errorResponse(res, 409, "Email already registered", "DUPLICATE_RESOURCE");
    const admin = await User.create({
      name,
      email: email.toLowerCase(),
      password: temporaryPassword,
      role: "ADMIN",
      isActive: true
    });
    return success(res, 201, "Administrator account created successfully", { admin: publicAdmin(admin) });
  } catch (error) { next(error); }
}

async function updateAdminStatus(req, res, next) {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== "boolean") {
      return validationError(res, [{ field: "isActive", message: "isActive must be true or false" }]);
    }
    const admin = await User.findOne({
      _id: req.params.id,
      role: { $in: adminRoles }
    });
    if (!admin) return errorResponse(res, 404, "Administrator account not found", "NOT_FOUND");
    const currentlyActive = admin.isActive !== false;
    if (currentlyActive === isActive) {
      return success(res, 200, "Administrator account status is unchanged", { admin: publicAdmin(admin) });
    }
    if (!isActive) {
      const activeCount = await User.countDocuments({
        role: { $in: adminRoles },
        isActive: { $ne: false }
      });
      if (activeCount <= 1) {
        return errorResponse(res, 409, "The last active administrator cannot be deactivated", "LAST_ACTIVE_ADMIN");
      }
    }
    admin.isActive = isActive;
    await admin.save();
    return success(res, 200, `Administrator account ${isActive ? "reactivated" : "deactivated"} successfully`, {
      admin: publicAdmin(admin)
    });
  } catch (error) { next(error); }
}

module.exports = { listAdmins, createAdmin, updateAdminStatus };
